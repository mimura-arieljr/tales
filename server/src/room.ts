import {
  ROOM_CAP, scaleCards, scaleValues, type ClientMessage, type RoomSnapshot, type Scale, type Selection,
} from '../../shared/protocol';

/** Room-wide round state, stored on the META item. */
export interface RoomMeta {
  revealed: boolean;
  scale: Scale;
  ticket: string | null;
  accepted: Selection | null;
  roundStartedAt: number | null;
  revealedAt: number | null;
}

/** Fields to change; null removes the field. */
export type MetaPatch = Partial<RoomMeta>;

export const DEFAULT_META: RoomMeta = {
  revealed: false, scale: 'fibonacci', ticket: null, accepted: null, roundStartedAt: null, revealedAt: null,
};

export interface RoomState extends RoomMeta {
  votes: Record<string, Selection>;
  /** connectionId to userId (undefined until the person sets a name) */
  connections: Record<string, string | undefined>;
}

export interface RoomStore {
  getRoom(roomId: string): Promise<RoomState>;
  getRoomOf(connectionId: string): Promise<string | null>;
  addConnection(roomId: string, connectionId: string): Promise<void>;
  setConnectionName(roomId: string, connectionId: string, userId: string): Promise<void>;
  removeConnection(connectionId: string): Promise<string | null>;
  putVote(roomId: string, userId: string, selection: Selection): Promise<void>;
  deleteVote(roomId: string, userId: string): Promise<void>;
  clearVotes(roomId: string): Promise<void>;
  updateMeta(roomId: string, patch: MetaPatch): Promise<void>;
  /** Atomically increments and returns the room's version. */
  bumpVersion(roomId: string): Promise<number>;
}

export type Outcome = { roomId: string; version: number; snapshot: RoomSnapshot; recipients: string[] } | null;

export function toSnapshot(state: RoomState): RoomSnapshot {
  const participants: string[] = [];
  for (const name of Object.values(state.connections)) {
    if (name && !participants.includes(name)) participants.push(name);
  }
  return {
    participants,
    users: { ...state.votes },
    revealed: state.revealed,
    scale: state.scale,
    ticket: state.ticket,
    accepted: state.accepted,
    roundStartedAt: state.roundStartedAt,
    revealedAt: state.revealedAt,
  };
}

// Bump before reading, so a snapshot labelled v includes every write up to v.
async function broadcast(store: RoomStore, roomId: string): Promise<Outcome> {
  const version = await store.bumpVersion(roomId);
  const state = await store.getRoom(roomId);
  return { roomId, version, snapshot: toSnapshot(state), recipients: Object.keys(state.connections) };
}

const newRound = (now: number): MetaPatch => ({ revealed: false, accepted: null, revealedAt: null, roundStartedAt: now });

export async function handleClientMessage(
  store: RoomStore,
  connectionId: string,
  msg: ClientMessage,
  now: number = Date.now(),
): Promise<Outcome> {
  switch (msg.action) {
    case 'ping':
      return null;
    case 'joinRoom': {
      const current = await store.getRoomOf(connectionId);
      const room = await store.getRoom(msg.roomId);
      if (current !== msg.roomId) {
        if (Object.keys(room.connections).length >= ROOM_CAP) return null;
        if (current) await store.removeConnection(connectionId);
        await store.addConnection(msg.roomId, connectionId);
      }
      if (msg.userId) await store.setConnectionName(msg.roomId, connectionId, msg.userId);
      if (room.roundStartedAt === null) await store.updateMeta(msg.roomId, { roundStartedAt: now });
      return broadcast(store, msg.roomId);
    }
    case 'leaveRoom': {
      if ((await store.getRoomOf(connectionId)) !== msg.roomId) return null;
      const room = await store.getRoom(msg.roomId);
      const name = room.connections[connectionId];
      await store.removeConnection(connectionId);
      // Drop the vote too, unless another tab with the same name is still here.
      const stillHere = Object.entries(room.connections).some(([c, n]) => c !== connectionId && n === name);
      if (name && !stillHere) await store.deleteVote(msg.roomId, name);
      return broadcast(store, msg.roomId);
    }
    case 'setName':
      if ((await store.getRoomOf(connectionId)) !== msg.roomId) return null;
      await store.setConnectionName(msg.roomId, connectionId, msg.userId);
      return broadcast(store, msg.roomId);
    case 'submitSelection': {
      const room = await store.getRoom(msg.roomId);
      if (room.revealed || !scaleCards(room.scale).includes(msg.selection)) return null;
      await store.putVote(msg.roomId, msg.userId, msg.selection);
      return broadcast(store, msg.roomId);
    }
    case 'reveal': {
      const room = await store.getRoom(msg.roomId);
      if (!room.revealed) await store.updateMeta(msg.roomId, { revealed: true, revealedAt: now });
      return broadcast(store, msg.roomId);
    }
    case 'reset':
      await store.clearVotes(msg.roomId);
      await store.updateMeta(msg.roomId, { ...newRound(now), ticket: null });
      return broadcast(store, msg.roomId);
    case 'setTicket':
      await store.updateMeta(msg.roomId, { ticket: msg.url });
      return broadcast(store, msg.roomId);
    case 'accept': {
      const room = await store.getRoom(msg.roomId);
      if (!room.revealed || !scaleValues(room.scale).includes(msg.value)) return null;
      await store.updateMeta(msg.roomId, { accepted: msg.value });
      return broadcast(store, msg.roomId);
    }
    case 'setScale':
      await store.clearVotes(msg.roomId);
      await store.updateMeta(msg.roomId, { ...newRound(now), scale: msg.scale });
      return broadcast(store, msg.roomId);
  }
}

export async function handleDisconnect(store: RoomStore, connectionId: string): Promise<Outcome> {
  const roomId = await store.removeConnection(connectionId);
  return roomId ? broadcast(store, roomId) : null;
}
