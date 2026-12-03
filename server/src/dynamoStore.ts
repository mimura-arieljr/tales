import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand, DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand,
  UpdateCommand, type QueryCommandInput,
} from '@aws-sdk/lib-dynamodb';
import type { Scale, Selection } from '../../shared/protocol';
import { DEFAULT_META, type RoomState, type RoomStore } from './room';

const TTL_SECONDS = 24 * 60 * 60;

const roomPk = (roomId: string) => `ROOM#${roomId}`;
const connPk = (connectionId: string) => `CONN#${connectionId}`;

/**
 * Single-table RoomStore.
 * - ROOM#id/META, ROOM#id/VOTE#user, ROOM#id/CONN#conn, CONN#conn/META
 */
export function createDynamoStore(
  tableName: string,
  client: DynamoDBDocumentClient = DynamoDBDocumentClient.from(new DynamoDBClient({})),
  now: () => number = Date.now,
): RoomStore {
  const nowSeconds = () => Math.floor(now() / 1000);
  const expiresAt = () => nowSeconds() + TTL_SECONDS;
  // TTL deletes lazily, so skip items that have expired but still exist.
  const live = (item: Record<string, unknown> | undefined) =>
    !!item && (item.expiresAt === undefined || Number(item.expiresAt) > nowSeconds());

  async function queryAll(input: Omit<QueryCommandInput, 'TableName'>) {
    const items: Record<string, unknown>[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const res = await client.send(new QueryCommand({ TableName: tableName, ...input, ExclusiveStartKey: start }));
      items.push(...(res.Items ?? []));
      start = res.LastEvaluatedKey;
    } while (start);
    return items;
  }

  const put = (Item: Record<string, unknown>) =>
    client.send(new PutCommand({ TableName: tableName, Item: { ...Item, expiresAt: expiresAt() } }));

  return {
    async getRoom(roomId) {
      const state: RoomState = { ...DEFAULT_META, votes: {}, connections: {} };
      const items = await queryAll({
        KeyConditionExpression: 'PK = :pk',
        FilterExpression: 'attribute_not_exists(expiresAt) OR expiresAt > :now',
        ExpressionAttributeValues: { ':pk': roomPk(roomId), ':now': nowSeconds() },
        ConsistentRead: true,
      });
      for (const it of items) {
        const sk = String(it.SK);
        if (sk === 'META') {
          state.revealed = it.revealed === true;
          if (it.scale === 'tshirt' || it.scale === 'fibonacci') state.scale = it.scale as Scale;
          state.ticket = typeof it.ticket === 'string' ? it.ticket : null;
          state.accepted = (it.accepted as Selection | undefined) ?? null;
          state.roundStartedAt = typeof it.roundStartedAt === 'number' ? it.roundStartedAt : null;
          state.revealedAt = typeof it.revealedAt === 'number' ? it.revealedAt : null;
        }
        else if (sk.startsWith('VOTE#')) state.votes[String(it.userId)] = it.selection as Selection;
        else if (sk.startsWith('CONN#')) state.connections[sk.slice(5)] = it.userId as string | undefined;
      }
      return state;
    },

    async getRoomOf(connectionId) {
      const res = await client.send(new GetCommand({ TableName: tableName, Key: { PK: connPk(connectionId), SK: 'META' } }));
      return live(res.Item) ? ((res.Item!.roomId as string | undefined) ?? null) : null;
    },

    async addConnection(roomId, connectionId) {
      await Promise.all([
        put({ PK: roomPk(roomId), SK: `CONN#${connectionId}` }),
        put({ PK: connPk(connectionId), SK: 'META', roomId }),
      ]);
    },

    async setConnectionName(roomId, connectionId, userId) {
      await client.send(new UpdateCommand({
        TableName: tableName,
        Key: { PK: roomPk(roomId), SK: `CONN#${connectionId}` },
        UpdateExpression: 'SET userId = :u, expiresAt = :e',
        ExpressionAttributeValues: { ':u': userId, ':e': expiresAt() },
      }));
    },

    async removeConnection(connectionId) {
      const roomId = await this.getRoomOf(connectionId);
      if (!roomId) return null;
      await Promise.all([
        client.send(new DeleteCommand({ TableName: tableName, Key: { PK: connPk(connectionId), SK: 'META' } })),
        client.send(new DeleteCommand({ TableName: tableName, Key: { PK: roomPk(roomId), SK: `CONN#${connectionId}` } })),
      ]);
      return roomId;
    },

    async putVote(roomId, userId, selection) {
      await put({ PK: roomPk(roomId), SK: `VOTE#${userId}`, userId, selection });
    },

    async deleteVote(roomId, userId) {
      await client.send(new DeleteCommand({ TableName: tableName, Key: { PK: roomPk(roomId), SK: `VOTE#${userId}` } }));
    },

    async clearVotes(roomId) {
      const items = await queryAll({
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :vote)',
        ExpressionAttributeValues: { ':pk': roomPk(roomId), ':vote': 'VOTE#' },
        ProjectionExpression: 'PK, SK',
        ConsistentRead: true,
      });
      for (let i = 0; i < items.length; i += 25) {
        await client.send(new BatchWriteCommand({
          RequestItems: {
            [tableName]: items.slice(i, i + 25).map((it) => ({ DeleteRequest: { Key: { PK: it.PK, SK: it.SK } } })),
          },
        }));
      }
    },

    // Updates META in place (never Put), so the version counter survives.
    async updateMeta(roomId, patch) {
      const names: Record<string, string> = {};
      const values: Record<string, unknown> = {};
      const sets: string[] = [];
      const removes: string[] = [];
      Object.entries(patch).forEach(([field, value], i) => {
        names[`#f${i}`] = field;
        if (value === null || value === undefined) removes.push(`#f${i}`);
        else { values[`:v${i}`] = value; sets.push(`#f${i} = :v${i}`); }
      });
      values[':e'] = expiresAt();
      sets.push('expiresAt = :e');
      await client.send(new UpdateCommand({
        TableName: tableName,
        Key: { PK: roomPk(roomId), SK: 'META' },
        UpdateExpression: `SET ${sets.join(', ')}${removes.length ? ` REMOVE ${removes.join(', ')}` : ''}`,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
      }));
    },

    async bumpVersion(roomId) {
      const res = await client.send(new UpdateCommand({
        TableName: tableName,
        Key: { PK: roomPk(roomId), SK: 'META' },
        UpdateExpression: 'ADD version :one SET expiresAt = :e',
        ExpressionAttributeValues: { ':one': 1, ':e': expiresAt() },
        ReturnValues: 'UPDATED_NEW',
      }));
      return Number(res.Attributes?.version ?? 0);
    },
  };
}
