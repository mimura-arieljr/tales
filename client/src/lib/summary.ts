import { COFFEE, type RoomSnapshot } from '../../../shared/protocol';

export interface RoundSummary {
  seats: string[];
  waitingOn: string[];
  voteCount: number;
  coffeeCount: number;
  average: number | null;
  mostCommonSize: string | null;
  agreement: boolean;
  status: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function summarize(s: RoomSnapshot): RoundSummary {
  const seats = [...s.participants];
  for (const name of Object.keys(s.users)) if (!seats.includes(name)) seats.push(name);
  // Stable order: the store returns connections in random-ID order.
  seats.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  const votes = Object.values(s.users).map(String);
  const real = votes.filter((v) => v !== COFFEE);
  const coffeeCount = votes.length - real.length;
  const numbers = real.map(Number).filter((n) => !Number.isNaN(n));
  const sizes = real.filter((v) => Number.isNaN(Number(v)));

  const average = numbers.length
    ? Math.round((numbers.reduce((a, b) => a + b, 0) / numbers.length) * 10) / 10
    : null;

  let mostCommonSize: string | null = null;
  if (!numbers.length && sizes.length) {
    const counts = new Map<string, number>();
    for (const v of sizes) counts.set(v, (counts.get(v) ?? 0) + 1);
    mostCommonSize = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  }

  const agreement = real.length >= 2 && real.every((v) => v === real[0]);
  const waitingOn = seats.filter((n) => !(n in s.users));

  let status: string;
  if (!s.revealed) {
    if (!seats.length) status = 'Enter your name to take a seat';
    else if (waitingOn.length) status = `Waiting on ${waitingOn.join(', ')}`;
    else status = 'Everyone has voted';
  } else {
    const parts = [real.length ? plural(real.length, 'vote') : 'No votes'];
    if (average !== null) parts.push(`average ${average}`);
    else if (mostCommonSize) parts.push(`mostly ${mostCommonSize}`);
    if (coffeeCount) parts.push(`${coffeeCount} coffee`);
    status = parts.join(', ');
  }

  return { seats, waitingOn, voteCount: real.length, coffeeCount, average, mostCommonSize, agreement, status };
}
