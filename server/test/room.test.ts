import { describe, expect, it } from 'vitest';
import { parseClientMessage, type ClientMessage } from '../../shared/protocol';
import { handleClientMessage, handleDisconnect } from '../src/room';
import { createMemoryStore } from '../src/memoryStore';

const ROOM = 'room01';

function msg(raw: object): ClientMessage {
  const m = parseClientMessage(raw);
  if (!m) throw new Error(`invalid test message ${JSON.stringify(raw)}`);
  return m;
}

describe('room logic', () => {
  it('join broadcasts a snapshot to everyone in the room', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    const out = await handleClientMessage(store, 'c2', msg({ action: 'joinRoom', roomId: ROOM }));
    expect(out?.recipients.sort()).toEqual(['c1', 'c2']);
    expect(out?.snapshot).toEqual({ participants: [], users: {}, revealed: false });
  });

  it('setName seats the participant', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    const out = await handleClientMessage(store, 'c1', msg({ action: 'setName', roomId: ROOM, userId: 'Ana' }));
    expect(out?.snapshot.participants).toEqual(['Ana']);
  });

  it('same name in two tabs is one seat', async () => {
    const store = createMemoryStore();
    for (const c of ['c1', 'c2']) {
      await handleClientMessage(store, c, msg({ action: 'joinRoom', roomId: ROOM }));
    }
    await handleClientMessage(store, 'c1', msg({ action: 'setName', roomId: ROOM, userId: 'Ana' }));
    const out = await handleClientMessage(store, 'c2', msg({ action: 'setName', roomId: ROOM, userId: 'Ana' }));
    expect(out?.snapshot.participants).toEqual(['Ana']);
  });

  it('trimmed names share a vote', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    await handleClientMessage(store, 'c1', msg({ action: 'submitSelection', roomId: ROOM, userId: 'Ben ', selection: '5' }));
    const out = await handleClientMessage(store, 'c1', msg({ action: 'submitSelection', roomId: ROOM, userId: 'Ben', selection: '8' }));
    expect(out?.snapshot.users).toEqual({ Ben: 8 });
  });

  it('late joiner sees revealed votes', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    await handleClientMessage(store, 'c1', msg({ action: 'submitSelection', roomId: ROOM, userId: 'Ana', selection: 5 }));
    await handleClientMessage(store, 'c1', msg({ action: 'reveal', roomId: ROOM }));
    const out = await handleClientMessage(store, 'c3', msg({ action: 'joinRoom', roomId: ROOM }));
    expect(out?.snapshot).toMatchObject({ revealed: true, users: { Ana: 5 } });
  });

  it('reset clears votes and keeps seats', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    await handleClientMessage(store, 'c1', msg({ action: 'setName', roomId: ROOM, userId: 'Ana' }));
    await handleClientMessage(store, 'c1', msg({ action: 'submitSelection', roomId: ROOM, userId: 'Ana', selection: 5 }));
    await handleClientMessage(store, 'c1', msg({ action: 'reveal', roomId: ROOM }));
    const out = await handleClientMessage(store, 'c1', msg({ action: 'reset', roomId: ROOM }));
    expect(out?.snapshot).toEqual({ participants: ['Ana'], users: {}, revealed: false });
  });

  it('disconnect keeps the vote but drops the seat', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    await handleClientMessage(store, 'c2', msg({ action: 'joinRoom', roomId: ROOM }));
    await handleClientMessage(store, 'c1', msg({ action: 'setName', roomId: ROOM, userId: 'Ana' }));
    await handleClientMessage(store, 'c1', msg({ action: 'submitSelection', roomId: ROOM, userId: 'Ana', selection: 5 }));
    const out = await handleDisconnect(store, 'c1');
    expect(out?.snapshot.participants).toEqual([]);
    expect(out?.snapshot.users).toEqual({ Ana: 5 });
    expect(out?.recipients).not.toContain('c1');
  });

  it('room cap rejects the 26th connection', async () => {
    const store = createMemoryStore();
    for (let i = 1; i <= 25; i++) {
      expect(await handleClientMessage(store, `c${i}`, msg({ action: 'joinRoom', roomId: ROOM }))).not.toBeNull();
    }
    expect(await handleClientMessage(store, 'c26', msg({ action: 'joinRoom', roomId: ROOM }))).toBeNull();
  });

  it('switching rooms removes the old connection', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: 'room02' }));
    expect((await store.getRoom(ROOM)).connections).not.toHaveProperty('c1');
  });

  it('each broadcast carries a higher version than the last', async () => {
    const store = createMemoryStore();
    const a = await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM }));
    const b = await handleClientMessage(store, 'c1', msg({ action: 'reveal', roomId: ROOM }));
    const c = await handleDisconnect(store, 'c1');
    expect(a!.version).toBeLessThan(b!.version);
    expect(b!.version).toBeLessThan(c!.version);
  });

  it('ping returns null', async () => {
    const store = createMemoryStore();
    expect(await handleClientMessage(store, 'c1', { action: 'ping' })).toBeNull();
  });
});
