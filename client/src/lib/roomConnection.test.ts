import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeWebSocket } from '../test/fakeWebSocket';
import { RoomConnection, backoffDelay } from './roomConnection';

function connect(onSnapshot = vi.fn()) {
  const conn = new RoomConnection({
    url: 'ws://test',
    onSnapshot,
    WebSocketImpl: FakeWebSocket as unknown as typeof WebSocket,
  });
  return { conn, onSnapshot };
}

beforeEach(() => { FakeWebSocket.reset(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());

describe('RoomConnection', () => {
  it('sends one joinRoom carrying the name on open, and again after a reconnect', () => {
    const { conn } = connect();
    conn.join('room01');
    conn.setName('Ana');
    FakeWebSocket.latest().serverOpen();
    // One message, so the name cannot race ahead of the join in separate Lambda invocations.
    const expected = [{ action: 'joinRoom', roomId: 'room01', userId: 'Ana' }];
    expect(FakeWebSocket.latest().sent).toEqual(expected);

    FakeWebSocket.latest().serverClose();
    vi.advanceTimersByTime(1000);
    FakeWebSocket.latest().serverOpen();
    expect(FakeWebSocket.instances).toHaveLength(2);
    expect(FakeWebSocket.latest().sent).toEqual(expected);
    conn.close();
  });

  it('reconnect delays are 1s, 2s, 4s ... capped at 30s and reset after open', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(backoffDelay)).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000]);

    const { conn } = connect();
    FakeWebSocket.latest().serverClose();
    vi.advanceTimersByTime(999);
    expect(FakeWebSocket.instances).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeWebSocket.instances).toHaveLength(2);

    FakeWebSocket.latest().serverClose();
    vi.advanceTimersByTime(1999);
    expect(FakeWebSocket.instances).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeWebSocket.instances).toHaveLength(3);

    FakeWebSocket.latest().serverOpen();
    FakeWebSocket.latest().serverClose();
    vi.advanceTimersByTime(1000);
    expect(FakeWebSocket.instances).toHaveLength(4);
    conn.close();
  });

  it('sends ping every 300000 ms while open and stops when closed', () => {
    const { conn } = connect();
    const ws = FakeWebSocket.latest();
    ws.serverOpen();
    vi.advanceTimersByTime(300_000);
    expect(ws.sent).toEqual([{ action: 'ping' }]);
    conn.close();
    vi.advanceTimersByTime(600_000);
    expect(ws.sent).toEqual([{ action: 'ping' }]);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('parses room:update and calls onSnapshot; ignores malformed frames', () => {
    const { conn, onSnapshot } = connect();
    const ws = FakeWebSocket.latest();
    ws.serverOpen();
    const payload = { participants: ['Ana'], users: { Ana: 5 }, revealed: false };
    ws.receive(JSON.stringify({ type: 'room:update', payload }));
    ws.receive('{nope');
    ws.receive(JSON.stringify({ type: 'other' }));
    expect(onSnapshot).toHaveBeenCalledTimes(1);
    expect(onSnapshot).toHaveBeenCalledWith(payload);
    conn.close();
  });

  it('drops snapshots older than the latest version seen', () => {
    const { conn, onSnapshot } = connect();
    const ws = FakeWebSocket.latest();
    ws.serverOpen();
    const snap = (revealed: boolean) => ({ participants: [], users: { Ana: 5 }, revealed });
    ws.receive(JSON.stringify({ type: 'room:update', version: 2, payload: snap(true) }));
    ws.receive(JSON.stringify({ type: 'room:update', version: 1, payload: snap(false) }));
    expect(onSnapshot).toHaveBeenCalledTimes(1);
    expect(onSnapshot).toHaveBeenLastCalledWith(snap(true));
    conn.close();
  });

  it('sends setTicket, accept and setScale for the joined room', () => {
    const { conn } = connect();
    conn.join('room01');
    expect(conn.setTicket('https://example.com/x')).toBe(false);
    FakeWebSocket.latest().serverOpen();
    expect(conn.setTicket('https://example.com/x')).toBe(true);
    conn.accept(5);
    conn.setScale('tshirt');
    expect(FakeWebSocket.latest().sent.slice(-3)).toEqual([
      { action: 'setTicket', roomId: 'room01', url: 'https://example.com/x' },
      { action: 'accept', roomId: 'room01', value: 5 },
      { action: 'setScale', roomId: 'room01', scale: 'tshirt' },
    ]);
    conn.close();
  });

  it('leave sends leaveRoom and forgets the room, so a reconnect does not rejoin', () => {
    const { conn } = connect();
    conn.join('room01');
    FakeWebSocket.latest().serverOpen();
    conn.leave();
    expect(FakeWebSocket.latest().sent.at(-1)).toEqual({ action: 'leaveRoom', roomId: 'room01' });
    expect(conn.vote('Ana', 5)).toBe(false);
    FakeWebSocket.latest().serverClose();
    vi.advanceTimersByTime(1000);
    FakeWebSocket.latest().serverOpen();
    expect(FakeWebSocket.latest().sent).toEqual([]);
    conn.close();
  });

  it('vote returns false while closed and true while open', () => {
    const { conn } = connect();
    conn.join('room01');
    expect(conn.vote('Ana', 5)).toBe(false);
    FakeWebSocket.latest().serverOpen();
    expect(conn.vote('Ana', 5)).toBe(true);
    expect(FakeWebSocket.latest().sent.at(-1)).toEqual({ action: 'submitSelection', roomId: 'room01', userId: 'Ana', selection: 5 });
    conn.close();
  });
});
