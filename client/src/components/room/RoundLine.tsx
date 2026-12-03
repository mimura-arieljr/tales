import type { RoomSnapshot, Selection } from '../../../../shared/protocol';
import { summarize } from '../../lib/summary';

interface Props {
  snapshot: RoomSnapshot;
  me: string;
  onAccept(value: Selection): void;
}

const list = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** One line under the table: what to do next, or the spread after the reveal. */
export function RoundLine({ snapshot, me, onAccept }: Props) {
  const s = summarize(snapshot, me);
  let text: string;
  if (!snapshot.revealed) {
    const others = s.waitingOn.filter((n) => n !== me);
    if (!Object.hasOwn(snapshot.users, me)) text = 'Pick a card from your hand.';
    else if (others.length) text = `Waiting on ${list(others)}.`;
    else text = 'Everyone has voted. Ready to reveal.';
  } else if (!s.spread) {
    text = 'No votes to compare.';
  } else if (String(s.spread.low) === String(s.spread.high)) {
    text = `Everyone picked ${s.spread.low}.`;
  } else {
    text = `Spread ${s.spread.low} to ${s.spread.high}. Ask the lowest and highest voter to explain.`;
  }
  const canAccept = snapshot.revealed && snapshot.accepted === null && s.mostLikely !== null;

  return (
    <div className="flex min-h-11 flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 text-center">
      <p role="status" className="text-[15px] text-foreground">{text}</p>
      {canAccept && (
        <button
          type="button"
          onClick={() => onAccept(s.mostLikely!)}
          className="h-9 rounded-full border border-border-strong px-4 text-sm font-semibold transition-colors hover:border-accent hover:text-accent"
        >
          Accept {String(s.mostLikely)}
        </button>
      )}
    </div>
  );
}
