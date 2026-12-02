import { ROOM_CAP, type ClientMessage, type RoomSnapshot, type Selection } from '../../shared/protocol';

export interface RoomState {
  revealed: boolean;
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
  clearVotes(roomId: string): Promise<void>;
  setRevealed(roomId: string, revealed: boolean): Promise<void>;
  /** Atomically increments and returns the room's version. */
  bumpVersion(roomId: string): Promise<number>;
}

export type Outcome = { roomId: string; version: number; snapshot: RoomSnapshot; recipients: string[] } | null;

export function toSnapshot(state: RoomState): RoomSnapshot {
  const participants: string[] = [];
  for (const name of Object.values(state.connections)) {
    if (name && !participants.includes(name)) participants.push(name);
  }
  return { participants, users: { ...state.votes }, revealed: state.revealed };
}

// Bump before reading, so a snapshot labelled v includes every write up to v.
async function broadcast(store: RoomStore, roomId: string): Promise<Outcome> {
  const version = await store.bumpVersion(roomId);
  const state = await store.getRoom(roomId);
  return { roomId, version, snapshot: toSnapshot(state), recipients: Object.keys(state.connections) };
}

export async function handleClientMessage(
  store: RoomStore,
  connectionId: string,
  msg: ClientMessage,
): Promise<Outcome> {
  switch (msg.action) {
    case 'ping':
      return null;
    case 'joinRoom': {
      const current = await store.getRoomOf(connectionId);
      if (current !== msg.roomId) {
        const room = await store.getRoom(msg.roomId);
        if (Object.keys(room.connections).length >= ROOM_CAP) return null;
        if (current) await store.removeConnection(connectionId);
        await store.addConnection(msg.roomId, connectionId);
      }
      if (msg.userId) await store.setConnectionName(msg.roomId, connectionId, msg.userId);
      return broadcast(store, msg.roomId);
    }
    case 'setName':
      if ((await store.getRoomOf(connectionId)) !== msg.roomId) return null;
      await store.setConnectionName(msg.roomId, connectionId, msg.userId);
      return broadcast(store, msg.roomId);
    case 'submitSelection':
      await store.putVote(msg.roomId, msg.userId, msg.selection);
      return broadcast(store, msg.roomId);
    case 'reveal':
      await store.setRevealed(msg.roomId, true);
      return broadcast(store, msg.roomId);
    case 'reset':
      await store.clearVotes(msg.roomId);
      await store.setRevealed(msg.roomId, false);
      return broadcast(store, msg.roomId);
  }
}

export async function handleDisconnect(store: RoomStore, connectionId: string): Promise<Outcome> {
  const roomId = await store.removeConnection(connectionId);
  return roomId ? broadcast(store, roomId) : null;
}
