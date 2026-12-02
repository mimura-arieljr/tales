import type { RoomSnapshot } from '../../../shared/protocol';

export const snap = (s: Partial<RoomSnapshot> = {}): RoomSnapshot => ({
  participants: [], users: {}, revealed: false, scale: 'fibonacci',
  ticket: null, accepted: null, roundStartedAt: null, revealedAt: null, ...s,
});
