import { ApiGatewayManagementApiClient, PostToConnectionCommand } from '@aws-sdk/client-apigatewaymanagementapi';
import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import { parseClientMessage, type ServerMessage } from '../../shared/protocol';
import { createDynamoStore } from './dynamoStore';
import { handleClientMessage, handleDisconnect, type Outcome, type RoomStore } from './room';

type WsEvent = APIGatewayProxyWebsocketEventV2 & { headers?: Record<string, string | undefined> };

const store: RoomStore = createDynamoStore(process.env.TABLE_NAME ?? '');
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const encoder = new TextEncoder();

function originOf(headers: WsEvent['headers']): string | undefined {
  if (!headers) return undefined;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === 'origin');
  return key ? headers[key] : undefined;
}

async function broadcast(event: WsEvent, outcome: Outcome): Promise<void> {
  if (!outcome) return;
  const { domainName, stage } = event.requestContext;
  const api = new ApiGatewayManagementApiClient({ endpoint: `https://${domainName}/${stage}` });
  const message: ServerMessage = { type: 'room:update', version: outcome.version, payload: outcome.snapshot };
  const Data = encoder.encode(JSON.stringify(message));

  const results = await Promise.allSettled(
    outcome.recipients.map((ConnectionId) => api.send(new PostToConnectionCommand({ ConnectionId, Data }))),
  );
  await Promise.all(results.map(async (r, i) => {
    if (r.status === 'fulfilled') return;
    const err = r.reason as { name?: string };
    if (err?.name === 'GoneException') await store.removeConnection(outcome.recipients[i]!);
    else console.error('PostToConnection failed', outcome.recipients[i], err);
  }));
}

export async function handler(event: WsEvent): Promise<{ statusCode: number }> {
  const { routeKey, connectionId } = event.requestContext;

  if (routeKey === '$connect') {
    const origin = originOf(event.headers);
    return { statusCode: origin && allowedOrigins.includes(origin) ? 200 : 403 };
  }
  if (routeKey === '$disconnect') {
    await broadcast(event, await handleDisconnect(store, connectionId));
    return { statusCode: 200 };
  }

  const msg = parseClientMessage(event.body);
  if (!msg) {
    console.info('Dropped invalid message', { routeKey, connectionId });
    return { statusCode: 200 };
  }
  await broadcast(event, await handleClientMessage(store, connectionId, msg));
  return { statusCode: 200 };
}
