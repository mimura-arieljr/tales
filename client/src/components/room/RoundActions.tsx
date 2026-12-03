import { useEffect, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';

interface Props {
  revealed: boolean;
  onNewRound(): void;
  onReveal(): void;
}

const CONFIRM_MS = 4000;
const btn = 'flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors';

/** Reveal and New round, under the hand. New round asks for a second click. */
export function RoundActions({ revealed, onNewRound, onReveal }: Props) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), CONFIRM_MS);
    return () => clearTimeout(t);
  }, [confirming]);

  return (
    <div className="mt-6 flex flex-wrap items-center justify-center gap-3 pb-6">
      <button
        type="button"
        onClick={onReveal}
        disabled={revealed}
        className={`${btn} bg-accent text-on-accent enabled:hover:bg-[#f8cad7] disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <Eye aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.25} />
        Reveal votes
      </button>
      <div className="relative">
        <button
          type="button"
          aria-describedby={confirming ? 'new-round-warning' : undefined}
          onClick={() => {
            if (confirming) { setConfirming(false); onNewRound(); } else setConfirming(true);
          }}
          className={`${btn} border ${confirming
            ? 'border-accent text-accent hover:bg-accent/10'
            : 'border-border-strong hover:border-[#5a5a64] hover:bg-panel'}`}
        >
          <RotateCcw aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.25} />
          {confirming ? 'Confirm new round' : 'New round'}
        </button>
        {confirming && (
          <div
            id="new-round-warning"
            role="tooltip"
            className="absolute left-1/2 top-full z-30 mt-2 w-56 -translate-x-1/2 rounded-lg border border-border-strong bg-panel px-3 py-2 text-center text-xs text-foreground shadow-lg"
          >
            Starts a new round for everyone and clears all votes.
          </div>
        )}
      </div>
    </div>
  );
}
