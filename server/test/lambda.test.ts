import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { ApiGatewayManagementApiClient, PostToConnectionCommand } from '@aws-sdk/client-apigatewaymanagementapi';
import type { RoomStore } from '../src/room';
import { createMemoryStore } from '../src/memoryStore';

let store: RoomStore;
// The handler builds its store at import, so delegate to the per-test store.
vi.mock('../src/dynamoStore', () => ({
  createDynamoStore: () => new Proxy({}, {
    get: (_t, key) => (store as unknown as Record<string | symbol, unknown>)[key],
  }),
}));

const api = mockClient(ApiGatewayManagementApiClient);
process.env.TABLE_NAME = 'tales';
process.env.ALLOWED_ORIGINS = 'https://abc.cloudfront.net';
const { handler } = await import('../src/lambda');

function event(routeKey: string, connectionId: string, body?: object, headers?: Record<string, string>) {
  return {
    requestContext: { routeKey, connectionId, domainName: 'ws.example.com', stage: 'prod' },
    body: body ? JSON.stringify(body) : undefined,
    headers,
  } as unknown as Parameters<typeof handler>[0];
}

const posted = () => api.commandCalls(PostToConnectionCommand).map((c) => ({
  to: c.args[0].input.ConnectionId,
  data: JSON.parse(new TextDecoder().decode(c.args[0].input.Data as Uint8Array)),
}));

async function joinTwo() {
  await store.addConnection('room01', 'c1');
  await store.addConnection('room01', 'c2');
}

beforeEach(() => {
  store = createMemoryStore();
  api.reset();
  api.on(PostToConnectionCommand).resolves({});
});

describe('lambda handler', () => {
  it('$connect rejects an unknown Origin with 403 and accepts an allowed one with 200', async () => {
    expect(await handler(event('$connect', 'c1', undefined, { Origin: 'https://evil.example' })))
      .toEqual({ statusCode: 403 });
    expect(await handler(event('$connect', 'c1', undefined, { origin: 'https://abc.cloudfront.net' })))
      .toEqual({ statusCode: 200 });
  });

  it('a submitSelection message posts a room:update to every recipient', async () => {
    await joinTwo();
    await handler(event('submitSelection', 'c1', { action: 'submitSelection', roomId: 'room01', userId: 'Ana', selection: '5' }));
    const payload = expect.objectContaining({ participants: [], users: { Ana: 5 }, revealed: false });
    expect(posted()).toEqual(expect.arrayContaining([
      { to: 'c1', data: { type: 'room:update', version: expect.any(Number), payload } },
      { to: 'c2', data: { type: 'room:update', version: expect.any(Number), payload } },
    ]));
    const client = api.commandCalls(PostToConnectionCommand)[0]!.thisValue as ApiGatewayManagementApiClient;
    const endpoint = await client.config.endpoint!();
    expect(`${endpoint.protocol}//${endpoint.hostname}${endpoint.path}`).toBe('https://ws.example.com/prod');
  });

  it('invalid body returns 200 and posts nothing', async () => {
    await joinTwo();
    expect(await handler(event('$default', 'c1', { action: 'reveal', roomId: 'x' }))).toEqual({ statusCode: 200 });
    expect(posted()).toHaveLength(0);
  });

  it('a 410 GoneException removes that stale connection', async () => {
    await joinTwo();
    api.on(PostToConnectionCommand, { ConnectionId: 'c2' })
      .rejects(Object.assign(new Error('gone'), { name: 'GoneException' }));
    await handler(event('reveal', 'c1', { action: 'reveal', roomId: 'room01' }));
    expect(await store.getRoomOf('c2')).toBeNull();
    expect(await store.getRoomOf('c1')).toBe('room01');
  });

  it('one failed post does not block the others', async () => {
    await joinTwo();
    api.on(PostToConnectionCommand, { ConnectionId: 'c1' })
      .rejects(Object.assign(new Error('boom'), { name: 'InternalServerErrorException' }));
    const res = await handler(event('reveal', 'c1', { action: 'reveal', roomId: 'room01' }));
    expect(res).toEqual({ statusCode: 200 });
    expect(api.commandCalls(PostToConnectionCommand).map((c) => c.args[0].input.ConnectionId)).toContain('c2');
    expect(await store.getRoomOf('c1')).toBe('room01');
  });

  it('$disconnect broadcasts the updated snapshot to the remaining connections', async () => {
    await joinTwo();
    await store.setConnectionName('room01', 'c1', 'Ana');
    await handler(event('$disconnect', 'c1'));
    expect(posted()).toEqual([
      { to: 'c2', data: { type: 'room:update', version: expect.any(Number), payload: expect.objectContaining({ participants: [], users: {}, revealed: false }) } },
    ]);
  });
});
