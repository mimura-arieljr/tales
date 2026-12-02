import type { Selection } from '../../shared/protocol';
import type { RoomState, RoomStore } from './room';

/** In-process RoomStore for local dev and tests. */
export function createMemoryStore(): RoomStore {
  const rooms = new Map<string, RoomState>();
  const roomOf = new Map<string, string>();
  const versions = new Map<string, number>();

  const room = (id: string): RoomState => {
    let r = rooms.get(id);
    if (!r) {
      r = { revealed: false, votes: {}, connections: {} };
      rooms.set(id, r);
    }
    return r;
  };
  const copy = (r: RoomState): RoomState => ({
    revealed: r.revealed,
    votes: { ...r.votes },
    connections: { ...r.connections },
  });

  return {
    async getRoom(id) { return copy(rooms.get(id) ?? { revealed: false, votes: {}, connections: {} }); },
    async getRoomOf(c) { return roomOf.get(c) ?? null; },
    async addConnection(id, c) { room(id).connections[c] = undefined; roomOf.set(c, id); },
    async setConnectionName(id, c, userId) { room(id).connections[c] = userId; },
    async removeConnection(c) {
      const id = roomOf.get(c);
      if (!id) return null;
      roomOf.delete(c);
      delete room(id).connections[c];
      return id;
    },
    async putVote(id, userId, sel: Selection) { room(id).votes[userId] = sel; },
    async clearVotes(id) { room(id).votes = {}; },
    async setRevealed(id, revealed) { room(id).revealed = revealed; },
    async bumpVersion(id) {
      const v = (versions.get(id) ?? 0) + 1;
      versions.set(id, v);
      return v;
    },
  };
}
