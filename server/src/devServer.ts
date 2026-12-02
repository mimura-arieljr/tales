import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { parseClientMessage, type ServerMessage } from '../../shared/protocol';
import { createMemoryStore } from './memoryStore';
import { handleClientMessage, handleDisconnect, type Outcome } from './room';

/** Local stand-in for API Gateway + Lambda, sharing the same room logic. */
export function startDevServer(opts: { port: number; allowedOrigins: string[] }) {
  const store = createMemoryStore();
  const sockets = new Map<string, WebSocket>();

  const wss = new WebSocketServer({
    port: opts.port,
    verifyClient: ({ origin }: { origin: string }) => opts.allowedOrigins.includes(origin),
  });

  const send = (outcome: Outcome) => {
    if (!outcome) return;
    const data = JSON.stringify(
      { type: 'room:update', version: outcome.version, payload: outcome.snapshot } satisfies ServerMessage,
    );
    for (const id of outcome.recipients) sockets.get(id)?.send(data);
  };

  wss.on('connection', (ws) => {
    const id = randomUUID();
    sockets.set(id, ws);
    // Serialise per connection so messages apply in the order sent.
    let queue = Promise.resolve();
    ws.on('message', (raw) => {
      queue = queue.then(async () => {
        const msg = parseClientMessage(String(raw));
        if (msg) send(await handleClientMessage(store, id, msg));
      });
    });
    ws.on('close', () => {
      sockets.delete(id);
      queue = queue.then(async () => send(await handleDisconnect(store, id)));
    });
  });

  return new Promise<{ port: number; close(): Promise<void> }>((resolve) => {
    wss.on('listening', () => {
      const address = wss.address();
      resolve({
        port: address && typeof address === 'object' ? address.port : opts.port,
        close: () => new Promise<void>((done) => {
          for (const ws of sockets.values()) ws.terminate();
          wss.close(() => done());
        }),
      });
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT) || 3001;
  startDevServer({ port, allowedOrigins: ['http://localhost:5173'] })
    .then((s) => console.log(`Tales dev server on ws://localhost:${s.port}`));
}
