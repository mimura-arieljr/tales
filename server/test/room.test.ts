import { describe, expect, it } from 'vitest';
import { parseClientMessage, type ClientMessage } from '../../shared/protocol';
import { handleClientMessage, handleDisconnect } from '../src/room';
import { createMemoryStore } from '../src/memoryStore';

const ROOM = 'room01';
const T0 = 1_700_000_000_000;
const EMPTY_META = { revealed: false, scale: 'fibonacci', ticket: null, accepted: null, revealedAt: null };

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
    expect(out?.snapshot).toMatchObject({ participants: [], users: {}, ...EMPTY_META });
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
    expect(out?.snapshot).toMatchObject({ participants: ['Ana'], users: {}, revealed: false });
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

  it('leaveRoom removes the seat and its vote, and tells everyone else', async () => {
    const store = createMemoryStore();
    for (const [c, name] of [['c1', 'Ana'], ['c2', 'Ben']] as const) {
      await handleClientMessage(store, c, msg({ action: 'joinRoom', roomId: ROOM, userId: name }));
      await handleClientMessage(store, c, msg({ action: 'submitSelection', roomId: ROOM, userId: name, selection: 5 }));
    }
    const out = await handleClientMessage(store, 'c1', msg({ action: 'leaveRoom', roomId: ROOM }));
    expect(out?.snapshot.participants).toEqual(['Ben']);
    expect(out?.snapshot.users).toEqual({ Ben: 5 });
    expect(out?.recipients).toEqual(['c2']);
    expect(await store.getRoomOf('c1')).toBeNull();
  });

  it('leaveRoom keeps the vote while another tab with the same name stays', async () => {
    const store = createMemoryStore();
    for (const c of ['c1', 'c2']) {
      await handleClientMessage(store, c, msg({ action: 'joinRoom', roomId: ROOM, userId: 'Ana' }));
    }
    await handleClientMessage(store, 'c1', msg({ action: 'submitSelection', roomId: ROOM, userId: 'Ana', selection: 3 }));
    const out = await handleClientMessage(store, 'c1', msg({ action: 'leaveRoom', roomId: ROOM }));
    expect(out?.snapshot.participants).toEqual(['Ana']);
    expect(out?.snapshot.users).toEqual({ Ana: 3 });
  });

  it('leaveRoom for a room the connection is not in does nothing', async () => {
    const store = createMemoryStore();
    await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM, userId: 'Ana' }));
    expect(await handleClientMessage(store, 'c1', msg({ action: 'leaveRoom', roomId: 'room02' }))).toBeNull();
    expect(await store.getRoomOf('c1')).toBe(ROOM);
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

  describe('round state', () => {
    async function seated(store = createMemoryStore()) {
      await handleClientMessage(store, 'c1', msg({ action: 'joinRoom', roomId: ROOM, userId: 'Ana' }), T0);
      return store;
    }
    const send = (store: ReturnType<typeof createMemoryStore>, raw: object, now = T0 + 1000) =>
      handleClientMessage(store, 'c1', msg({ roomId: ROOM, ...raw }), now);

    it('the first join starts the round timer, later joins keep it', async () => {
      const store = await seated();
      const out = await handleClientMessage(store, 'c2', msg({ action: 'joinRoom', roomId: ROOM, userId: 'Ben' }), T0 + 5000);
      expect(out?.snapshot.roundStartedAt).toBe(T0);
    });

    it('setTicket stores the link for everyone, blank clears it', async () => {
      const store = await seated();
      const set = await send(store, { action: 'setTicket', url: 'https://acme.atlassian.net/browse/PAY-214' });
      expect(set?.snapshot.ticket).toBe('https://acme.atlassian.net/browse/PAY-214');
      expect(set?.recipients).toEqual(['c1']);
      expect((await send(store, { action: 'setTicket', url: '' }))?.snapshot.ticket).toBeNull();
    });

    it('reveal records when it happened', async () => {
      const store = await seated();
      const out = await send(store, { action: 'reveal' }, T0 + 42_000);
      expect(out?.snapshot).toMatchObject({ revealed: true, revealedAt: T0 + 42_000 });
    });

    it('votes are refused after the reveal and off the room scale', async () => {
      const store = await seated();
      expect(await send(store, { action: 'submitSelection', userId: 'Ana', selection: 'M-Green' })).toBeNull();
      await send(store, { action: 'reveal' });
      expect(await send(store, { action: 'submitSelection', userId: 'Ana', selection: 5 })).toBeNull();
    });

    it('accept locks a value only after the reveal', async () => {
      const store = await seated();
      expect(await send(store, { action: 'accept', value: 5 })).toBeNull();
      await send(store, { action: 'reveal' });
      expect((await send(store, { action: 'accept', value: 5 }))?.snapshot.accepted).toBe(5);
    });

    it('reset clears votes, reveal, lock and ticket, and restarts the timer', async () => {
      const store = await seated();
      await send(store, { action: 'setTicket', url: 'https://example.com/x' });
      await send(store, { action: 'submitSelection', userId: 'Ana', selection: 5 });
      await send(store, { action: 'reveal' });
      await send(store, { action: 'accept', value: 5 });
      const out = await send(store, { action: 'reset' }, T0 + 90_000);
      expect(out?.snapshot).toMatchObject({
        users: {}, revealed: false, accepted: null, ticket: null, revealedAt: null, roundStartedAt: T0 + 90_000,
      });
    });

    it('setScale switches the room scale and starts a new round but keeps the ticket', async () => {
      const store = await seated();
      await send(store, { action: 'setTicket', url: 'https://example.com/x' });
      await send(store, { action: 'submitSelection', userId: 'Ana', selection: 5 });
      const out = await send(store, { action: 'setScale', scale: 'tshirt' }, T0 + 7000);
      expect(out?.snapshot).toMatchObject({
        scale: 'tshirt', users: {}, revealed: false, ticket: 'https://example.com/x', roundStartedAt: T0 + 7000,
      });
      expect(await send(store, { action: 'submitSelection', userId: 'Ana', selection: 'M-Green' })).not.toBeNull();
    });
  });

  it('ping returns null', async () => {
    const store = createMemoryStore();
    expect(await handleClientMessage(store, 'c1', { action: 'ping' })).toBeNull();
  });
});
