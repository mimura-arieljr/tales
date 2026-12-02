// Message contract shared by the client, the Lambda handler and the dev server.

export const STORY_POINTS: readonly number[] = [1, 2, 3, 5, 8, 13, 21, 34];
export const TSHIRT_SIZES: readonly string[] = [
  'XS-Green', 'XS-Yellow', 'XS-Red',
  'S-Green', 'S-Yellow', 'S-Red',
  'M-Green', 'M-Yellow', 'M-Red',
  'L-Green', 'L-Yellow', 'L-Red',
  'XL-Green', 'XL-Yellow', 'XL-Red',
];
export const COFFEE = 'coffee';
export const ROOM_CAP = 25;

export type Selection = number | string;

export type ClientMessage =
  | { action: 'joinRoom'; roomId: string; userId?: string }
  | { action: 'setName'; roomId: string; userId: string }
  | { action: 'submitSelection'; roomId: string; userId: string; selection: Selection }
  | { action: 'reveal'; roomId: string }
  | { action: 'reset'; roomId: string }
  | { action: 'ping' };

export interface RoomSnapshot {
  participants: string[];
  users: Record<string, Selection>;
  revealed: boolean;
}

export interface ServerMessage {
  type: 'room:update';
  /** Increases with every room change; clients ignore anything older than what they have shown. */
  version: number;
  payload: RoomSnapshot;
}

const PRINTABLE = /^[^\p{Cc}]+$/u;

function text(v: unknown, min: number, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length >= min && t.length <= max && PRINTABLE.test(t) ? t : null;
}

function selection(v: unknown): Selection | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  if (STORY_POINTS.includes(n)) return n;
  if (typeof v === 'string' && (v === COFFEE || TSHIRT_SIZES.includes(v))) return v;
  return null;
}

/** Validates and normalises a raw client frame; returns null when invalid. */
export function parseClientMessage(raw: unknown): ClientMessage | null {
  let o: unknown = raw;
  if (typeof raw === 'string') {
    try { o = JSON.parse(raw); } catch { return null; }
  }
  if (!o || typeof o !== 'object') return null;
  const m = o as Record<string, unknown>;
  if (m.action === 'ping') return { action: 'ping' };

  const roomId = text(m.roomId, 6, 32);
  if (!roomId) return null;

  switch (m.action) {
    case 'joinRoom': {
      if (m.userId === undefined || m.userId === '') {
        return m.userId === '' ? { action: 'joinRoom', roomId, userId: '' } : { action: 'joinRoom', roomId };
      }
      const userId = text(m.userId, 1, 30);
      return userId ? { action: 'joinRoom', roomId, userId } : null;
    }
    case 'setName': {
      const userId = text(m.userId, 1, 30);
      return userId ? { action: 'setName', roomId, userId } : null;
    }
    case 'submitSelection': {
      const userId = text(m.userId, 1, 30);
      const sel = selection(m.selection);
      return userId && sel !== null ? { action: 'submitSelection', roomId, userId, selection: sel } : null;
    }
    case 'reveal':
    case 'reset':
      return { action: m.action, roomId };
    default:
      return null;
  }
}
