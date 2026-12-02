import { Coffee } from 'lucide-react';
import { COFFEE, type Selection } from '../../../../shared/protocol';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { CARD_H, CARD_W, LIFT, fanLayout } from '../../lib/fan';

interface Props {
  cards: Selection[];
  selected: Selection | undefined;
  locked: boolean;
  onVote(value: Selection): void;
}

const label = (v: Selection) => (v === COFFEE ? 'Skip this vote (coffee)' : `Vote ${String(v)}`);

function Face({ value, size }: { value: Selection; size: 'fan' | 'grid' }) {
  if (value === COFFEE) return <Coffee aria-hidden="true" className={size === 'fan' ? 'h-7 w-7' : 'h-5 w-5'} strokeWidth={1.5} />;
  const [main, sub] = String(value).split('-');
  return (
    <span className="flex flex-col items-center leading-none">
      <span className={size === 'fan' ? 'text-[30px] font-bold' : 'text-xl font-bold'}>{main}</span>
      {sub && <span className="mt-1 text-[11px] font-medium">{sub}</span>}
    </span>
  );
}

const cardClass = (on: boolean) =>
  `flex items-center justify-center rounded-xl border transition-[transform,background-color,border-color] duration-200 motion-reduce:transition-none disabled:cursor-not-allowed ${
    on ? 'border-accent bg-accent text-on-accent' : 'border-border-strong bg-[#232329] text-foreground enabled:hover:border-[#5a5a64]'
  }`;

/** The player's cards: a fan on wide screens, a grid on narrow ones. Tapping votes at once. */
export function Hand({ cards, selected, locked, onVote }: Props) {
  const wide = useMediaQuery('(min-width: 768px)');
  const hint = locked
    ? 'Votes are revealed. Your hand is locked until the next round.'
    : 'Tap a card to vote. You can change it until the reveal.';
  const isOn = (v: Selection) => selected !== undefined && String(selected) === String(v);

  return (
    <section aria-label="Your hand" className="flex w-full flex-col items-center">
      <p className="mb-3 px-4 text-center text-sm text-muted">{hint}</p>
      {wide ? (
        <div
          data-testid="hand"
          data-layout="fan"
          className={`relative w-full overflow-clip ${locked ? 'opacity-50' : ''}`}
          style={{ height: CARD_H + LIFT + 20 }}
        >
          {fanLayout(cards.length).map((pos, i) => {
            const v = cards[i]!;
            const on = isOn(v);
            return (
              <button
                key={String(v)}
                type="button"
                aria-label={label(v)}
                aria-pressed={on}
                disabled={locked}
                onClick={() => onVote(v)}
                className={`absolute ${cardClass(on)}`}
                style={{
                  width: CARD_W,
                  height: CARD_H,
                  left: `calc(50% + ${pos.x - CARD_W / 2}px)`,
                  top: LIFT + 8,
                  transformOrigin: '50% 100%',
                  transform: `translateY(${pos.y - (on ? LIFT : 0)}px) rotate(${pos.rotate}deg)`,
                  zIndex: on ? 20 : i,
                }}
              >
                <Face value={v} size="fan" />
              </button>
            );
          })}
        </div>
      ) : (
        <div
          data-testid="hand"
          data-layout="grid"
          className={`flex max-w-md flex-wrap justify-center gap-2 px-4 pb-4 ${locked ? 'opacity-50' : ''}`}
        >
          {cards.map((v) => {
            const on = isOn(v);
            return (
              <button
                key={String(v)}
                type="button"
                aria-label={label(v)}
                aria-pressed={on}
                disabled={locked}
                onClick={() => onVote(v)}
                className={`h-[72px] w-14 ${cardClass(on)} ${on ? '-translate-y-1.5' : ''}`}
              >
                <Face value={v} size="grid" />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
