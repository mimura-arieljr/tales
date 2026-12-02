import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { startDevServer } from '../src/devServer';

const ORIGIN = 'http://localhost:5173';
let server: Awaited<ReturnType<typeof startDevServer>> | undefined;

afterEach(async () => { await server?.close(); server = undefined; });

function open(port: number, origin = ORIGIN): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin });
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

function collect(ws: WebSocket): unknown[] {
  const msgs: unknown[] = [];
  ws.on('message', (d) => msgs.push(JSON.parse(String(d))));
  return msgs;
}

const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
};

describe('dev server', () => {
  it("two clients see each other's vote and the reveal", async () => {
    server = await startDevServer({ port: 0, allowedOrigins: [ORIGIN] });
    const c1 = await open(server.port);
    const c2 = await open(server.port);
    const got = collect(c2);
    const send = (ws: WebSocket, m: object) => ws.send(JSON.stringify(m));

    send(c1, { action: 'joinRoom', roomId: 'room01', userId: '' });
    send(c2, { action: 'joinRoom', roomId: 'room01', userId: '' });
    await until(() => got.length >= 1);
    send(c1, { action: 'setName', roomId: 'room01', userId: 'Ana' });
    send(c1, { action: 'submitSelection', roomId: 'room01', userId: 'Ana', selection: '5' });
    send(c2, { action: 'reveal', roomId: 'room01' });

    const want = { participants: ['Ana'], users: { Ana: 5 }, revealed: true };
    const last = () => got.at(-1) as { payload?: Record<string, unknown> } | undefined;
    const pick = (p?: Record<string, unknown>) => p && { participants: p.participants, users: p.users, revealed: p.revealed };
    await until(() => JSON.stringify(pick(last()?.payload)) === JSON.stringify(want));
    expect(last()).toEqual({ type: 'room:update', version: expect.any(Number), payload: expect.objectContaining(want) });
    c1.close(); c2.close();
  });

  it('rejects a foreign origin', async () => {
    server = await startDevServer({ port: 0, allowedOrigins: [ORIGIN] });
    await expect(open(server.port, 'https://evil.example')).rejects.toThrow();
  });
});
