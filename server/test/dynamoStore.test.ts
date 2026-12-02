import { beforeEach, describe, expect, it } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand, DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import { createDynamoStore } from '../src/dynamoStore';

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'ap-southeast-2' }));
const ddb = mockClient(doc);
const NOW = 1_000_000_000_000;
const store = () => createDynamoStore('tales', doc, () => NOW);

beforeEach(() => ddb.reset());

describe('createDynamoStore', () => {
  it('getRoom queries ROOM#id with ConsistentRead and folds items into RoomState', async () => {
    ddb.on(QueryCommand).resolves({
      Items: [
        { PK: 'ROOM#room01', SK: 'META', revealed: true },
        { PK: 'ROOM#room01', SK: 'VOTE#Ana', userId: 'Ana', selection: 5 },
        { PK: 'ROOM#room01', SK: 'CONN#c1', userId: 'Ana' },
      ],
    });
    expect(await store().getRoom('room01')).toEqual({
      revealed: true, votes: { Ana: 5 }, connections: { c1: 'Ana' },
    });
    const input = ddb.commandCalls(QueryCommand)[0]!.args[0].input;
    expect(input.ConsistentRead).toBe(true);
    expect(input.KeyConditionExpression).toBe('PK = :pk');
    expect(input.ExpressionAttributeValues).toEqual({ ':pk': 'ROOM#room01' });
  });

  it('writes set expiresAt to now + 86400 seconds', async () => {
    ddb.on(PutCommand).resolves({});
    await store().putVote('room01', 'Ana', 5);
    const item = ddb.commandCalls(PutCommand)[0]!.args[0].input.Item;
    expect(item).toEqual({
      PK: 'ROOM#room01', SK: 'VOTE#Ana', userId: 'Ana', selection: 5, expiresAt: 1_000_086_400,
    });
  });

  it('removeConnection deletes both connection items and returns the roomId', async () => {
    ddb.on(GetCommand).resolves({ Item: { PK: 'CONN#c1', SK: 'META', roomId: 'room01' } });
    ddb.on(DeleteCommand).resolves({});
    expect(await store().removeConnection('c1')).toBe('room01');
    const keys = ddb.commandCalls(DeleteCommand).map((c) => c.args[0].input.Key);
    expect(keys).toEqual(expect.arrayContaining([
      { PK: 'CONN#c1', SK: 'META' },
      { PK: 'ROOM#room01', SK: 'CONN#c1' },
    ]));
  });

  it('removeConnection returns null for an unknown connection', async () => {
    ddb.on(GetCommand).resolves({});
    expect(await store().removeConnection('c9')).toBeNull();
    expect(ddb.commandCalls(DeleteCommand)).toHaveLength(0);
  });

  it('clearVotes deletes every VOTE# item in the room', async () => {
    ddb.on(QueryCommand).resolves({
      Items: [
        { PK: 'ROOM#room01', SK: 'VOTE#Ana' },
        { PK: 'ROOM#room01', SK: 'VOTE#Ben' },
      ],
    });
    ddb.on(BatchWriteCommand).resolves({});
    await store().clearVotes('room01');
    const q = ddb.commandCalls(QueryCommand)[0]!.args[0].input;
    expect(q.KeyConditionExpression).toBe('PK = :pk AND begins_with(SK, :vote)');
    const req = ddb.commandCalls(BatchWriteCommand)[0]!.args[0].input.RequestItems!['tales'];
    expect(req).toEqual([
      { DeleteRequest: { Key: { PK: 'ROOM#room01', SK: 'VOTE#Ana' } } },
      { DeleteRequest: { Key: { PK: 'ROOM#room01', SK: 'VOTE#Ben' } } },
    ]);
  });
});
