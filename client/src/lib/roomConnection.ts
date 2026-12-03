import type { ClientMessage, RoomSnapshot, Scale, Selection, ServerMessage } from '../../../shared/protocol';

export type ConnectionStatus = 'connecting' | 'open' | 'closed';

const PING_MS = 5 * 60 * 1000;
const OPEN = 1;

/** Reconnect delay for the nth consecutive failure: 1s doubling, max 30s. */
export function backoffDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 30_000);
}

interface Options {
  url: string;
  onSnapshot(s: RoomSnapshot): void;
  onStatus?(s: ConnectionStatus): void;
  WebSocketImpl?: typeof WebSocket;
}

/**
 * One reconnecting WebSocket to the Tales API.
 * - Remembers the room and name, and re-sends them as one joinRoom after every reconnect.
 * - Drops snapshots older than the newest one shown (Lambda invocations can finish out of order).
 * - Sends a ping every 5 minutes to stay under API Gateway's 10-minute idle timeout.
 */
export class RoomConnection {
  private ws: WebSocket | null = null;
  private attempt = 0;
  private closedByUser = false;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private roomId: string | null = null;
  private userId = '';
  private lastVersion = 0;
  private readonly opts: Options;

  constructor(opts: Options) {
    this.opts = opts;
    this.connect();
  }

  // joinRoom carries the name, so the two cannot race in separate Lambda invocations.
  join(roomId: string): void {
    if (roomId !== this.roomId) this.lastVersion = 0;
    this.roomId = roomId;
    this.send({ action: 'joinRoom', roomId, userId: this.userId });
  }

  /** Leaves the room and forgets it, so a reconnect does not rejoin. */
  leave(): void {
    if (this.roomId) this.send({ action: 'leaveRoom', roomId: this.roomId });
    this.roomId = null;
    this.lastVersion = 0;
  }

  setName(userId: string): void {
    this.userId = userId;
    if (this.roomId && userId) this.send({ action: 'joinRoom', roomId: this.roomId, userId });
  }

  /** Returns false when the vote could not be sent (not connected). */
  vote(userId: string, selection: Selection): boolean {
    return !!this.roomId && this.send({ action: 'submitSelection', roomId: this.roomId, userId, selection });
  }

  reveal(): boolean {
    return !!this.roomId && this.send({ action: 'reveal', roomId: this.roomId });
  }

  reset(): boolean {
    return !!this.roomId && this.send({ action: 'reset', roomId: this.roomId });
  }

  /** A validated http(s) link, or null to clear. The server validates again. */
  setTicket(url: string | null): boolean {
    return !!this.roomId && this.send({ action: 'setTicket', roomId: this.roomId, url });
  }

  accept(value: Selection): boolean {
    return !!this.roomId && this.send({ action: 'accept', roomId: this.roomId, value });
  }

  setScale(scale: Scale): boolean {
    return !!this.roomId && this.send({ action: 'setScale', roomId: this.roomId, scale });
  }

  close(): void {
    this.closedByUser = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.pingTimer);
    this.ws?.close();
  }

  private connect(): void {
    const Impl = this.opts.WebSocketImpl ?? WebSocket;
    const ws = new Impl(this.opts.url);
    this.ws = ws;
    this.opts.onStatus?.('connecting');

    ws.onopen = () => {
      this.attempt = 0;
      this.lastVersion = 0;
      this.opts.onStatus?.('open');
      if (this.roomId) this.join(this.roomId);
      this.pingTimer = setInterval(() => this.send({ action: 'ping' }), PING_MS);
    };
    ws.onmessage = (e: MessageEvent) => {
      try {
        const msg = JSON.parse(String(e.data)) as Partial<ServerMessage>;
        if (msg.type !== 'room:update' || !msg.payload) return;
        if (typeof msg.version === 'number') {
          if (msg.version < this.lastVersion) return;
          this.lastVersion = msg.version;
        }
        this.opts.onSnapshot(msg.payload);
      } catch {
        // Ignore malformed frames.
      }
    };
    ws.onclose = () => {
      clearInterval(this.pingTimer);
      this.opts.onStatus?.('closed');
      if (this.closedByUser) return;
      this.retryTimer = setTimeout(() => this.connect(), backoffDelay(this.attempt++));
    };
  }

  private send(msg: ClientMessage): boolean {
    if (this.ws?.readyState !== OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }
}
