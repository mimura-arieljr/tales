// Minimal WebSocket stand-in for RoomConnection tests.
export class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 3;

  readyState = FakeWebSocket.CONNECTING;
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  url: string;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) { this.sent.push(JSON.parse(data)); }
  close() { this.serverClose(); }

  serverOpen() { this.readyState = FakeWebSocket.OPEN; this.onopen?.(); }
  serverClose() {
    if (this.readyState === FakeWebSocket.CLOSED) return;
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.();
  }
  receive(data: string) { this.onmessage?.({ data }); }

  static latest() { return FakeWebSocket.instances.at(-1)!; }
  static reset() { FakeWebSocket.instances = []; }
}
