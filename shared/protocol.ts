// Message contract shared by the client, the Lambda handler and the dev server.

import { normalizeTicketUrl } from './ticket';

export const STORY_POINTS: readonly number[] = [0, 1, 2, 3, 5, 8, 13, 21];
export const TSHIRT_SIZES: readonly string[] = [
  'XS-Green', 'XS-Yellow', 'XS-Red',
  'S-Green', 'S-Yellow', 'S-Red',
  'M-Green', 'M-Yellow', 'M-Red',
  'L-Green', 'L-Yellow', 'L-Red',
  'XL-Green', 'XL-Yellow', 'XL-Red',
];
export const COFFEE = 'coffee';
export const UNSURE = '?';
export const SCALES = ['fibonacci', 'tshirt'] as const;
export type Scale = (typeof SCALES)[number];
export const ROOM_CAP = 25;
/** Room codes: 4 to 6 letters or numbers. The client upper-cases them. */
export const ROOM_ID = /^[A-Za-z0-9]{4,6}$/;

export type Selection = number | string;

/** Values with a place on the scale, in order; excludes ? and coffee. */
export function scaleValues(scale: Scale): readonly Selection[] {
  return scale === 'tshirt' ? TSHIRT_SIZES : STORY_POINTS;
}

/** Every card in the hand for a scale. */
export function scaleCards(scale: Scale): Selection[] {
  return [...scaleValues(scale), UNSURE, COFFEE];
}

export type ClientMessage =
  | { action: 'joinRoom'; roomId: string; userId?: string }
  | { action: 'setName'; roomId: string; userId: string }
  | { action: 'submitSelection'; roomId: string; userId: string; selection: Selection }
  | { action: 'leaveRoom'; roomId: string }
  | { action: 'reveal'; roomId: string }
  | { action: 'reset'; roomId: string }
  | { action: 'setTicket'; roomId: string; url: string | null }
  | { action: 'accept'; roomId: string; value: Selection }
  | { action: 'setScale'; roomId: string; scale: Scale }
  | { action: 'ping' };

export interface RoomSnapshot {
  participants: string[];
  users: Record<string, Selection>;
  revealed: boolean;
  scale: Scale;
  /** Validated http(s) link, or null. */
  ticket: string | null;
  /** The value the room accepted after the reveal, or null. */
  accepted: Selection | null;
  /** Epoch ms when the round started, and when it was revealed. */
  roundStartedAt: number | null;
  revealedAt: number | null;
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

// A value on either scale, or null.
function scaled(v: unknown): Selection | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  if (STORY_POINTS.includes(n)) return n;
  if (typeof v === 'string' && TSHIRT_SIZES.includes(v)) return v;
  return null;
}

function selection(v: unknown): Selection | null {
  return v === COFFEE || v === UNSURE ? v : scaled(v);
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

  const roomId = typeof m.roomId === 'string' ? m.roomId.trim() : '';
  if (!ROOM_ID.test(roomId)) return null;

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
    case 'leaveRoom':
    case 'reveal':
    case 'reset':
      return { action: m.action, roomId };
    case 'setTicket': {
      if (typeof m.url !== 'string') return null;
      const res = normalizeTicketUrl(m.url);
      return res.ok ? { action: 'setTicket', roomId, url: res.url } : null;
    }
    case 'accept': {
      const value = scaled(m.value);
      return value !== null ? { action: 'accept', roomId, value } : null;
    }
    case 'setScale':
      return SCALES.includes(m.scale as Scale) ? { action: 'setScale', roomId, scale: m.scale as Scale } : null;
    default:
      return null;
  }
}
