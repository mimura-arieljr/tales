import { COFFEE, UNSURE, scaleValues, type RoomSnapshot, type Selection } from '../../../shared/protocol';

export interface RoundSummary {
  /** Seat order: me first (bottom of the table), then everyone else by name. */
  seats: string[];
  waitingOn: string[];
  /** Seats with a vote other than coffee. */
  votedCount: number;
  total: number;
  mostLikely: Selection | null;
  spread: { low: Selection; high: Selection } | null;
  agreement: boolean;
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

export function summarize(s: RoomSnapshot, me?: string): RoundSummary {
  const names = [...s.participants];
  for (const name of Object.keys(s.users)) if (!names.includes(name)) names.push(name);
  // Stable order: the store returns connections in random-ID order.
  names.sort(byName);
  const at = me ? names.indexOf(me) : -1;
  const seats = at > 0 ? [...names.slice(at), ...names.slice(0, at)] : names;

  const voted = (n: string) => Object.hasOwn(s.users, n);
  const waitingOn = seats.filter((n) => !voted(n));
  const votedCount = seats.filter((n) => voted(n) && s.users[n] !== COFFEE).length;

  // Rank real votes by their position on the room's scale; ? and coffee have none.
  const scale = scaleValues(s.scale);
  const ranks = Object.values(s.users)
    .map((v) => scale.indexOf(v))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b);
  const mostLikely = ranks.length ? scale[ranks[Math.floor((ranks.length - 1) / 2)]!]! : null;
  const spread = ranks.length ? { low: scale[ranks[0]!]!, high: scale[ranks.at(-1)!]! } : null;

  const real = Object.values(s.users).filter((v) => v !== COFFEE && v !== UNSURE).map(String);
  const agreement = real.length >= 2 && real.every((v) => v === real[0]);

  return { seats, waitingOn, votedCount, total: seats.length, mostLikely, spread, agreement };
}
