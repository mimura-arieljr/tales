import { ROOM_ID } from '../../../shared/protocol';

/** A valid room code: 4 to 6 letters or numbers. */
export const isRoomCode = (code: string) => ROOM_ID.test(code);

/**
 * Turns what was typed or pasted into the join field into a room code.
 * - An invite link gives its ?room= value; a link without one gives ''.
 * - Upper-cased, letters and numbers only, at most 6.
 */
export function codeFromInput(raw: string): string {
  const text = raw.trim();
  const param = /[?&]room=([^&#\s]*)/i.exec(text);
  if (!param && /^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return '';
  return (param ? param[1]! : text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}
