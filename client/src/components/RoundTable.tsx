import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useAnimate } from 'motion/react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { Coffee, VenetianMask } from 'lucide-react';
import { COFFEE, type RoomSnapshot, type Selection } from '../../../shared/protocol';
import { layoutSeats } from '../lib/seating';
import { summarize } from '../lib/summary';

const MAX_H = 560;
const MIN_H = 360;
const FLIP_STAGGER = 0.12;
const GLOW = '#40ffaa';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(360);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.clientWidth) setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function CountUp({ value }: { value: number }) {
  const reduce = usePrefersReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setShown(value); return; }
    const controls = animate(0, value, { duration: 0.6, ease: 'easeOut', onUpdate: (v) => setShown(v) });
    return () => controls.stop();
  }, [value, reduce]);
  return <>{reduce ? value : Math.round(shown * 10) / 10}</>;
}

interface SeatProps {
  name: string;
  vote: Selection | undefined;
  revealed: boolean;
  order: number;
  me: boolean;
  glow: boolean;
  chipW: number;
  chipH: number;
  seatW: number;
  toCenter: { x: number; y: number };
}

function Seat({ name, vote, revealed, order, me, glow, chipW, chipH, seatW, toCenter }: SeatProps) {
  const reduce = usePrefersReducedMotion();
  const [scope, run] = useAnimate();
  const last = useRef(vote);
  const voted = vote !== undefined;
  const isCoffee = vote === COFFEE;
  const fontSize = Math.max(10, Math.round(chipW * 0.4));

  // Re-vote: a small nudge instead of a new chip.
  useEffect(() => {
    const prev = last.current;
    last.current = vote;
    if (prev !== undefined && vote !== undefined && prev !== vote && !reduce && scope.current) {
      run(scope.current, { y: [0, -6, 0] }, { duration: 0.35 });
    }
  }, [vote, reduce, run, scope]);

  const label = !voted ? `${name} has not voted` : revealed ? `${name} voted ${String(vote)}` : `${name} has voted`;

  return (
    <div data-testid="seat" className="flex flex-col items-center" style={{ width: seatW }}>
      <div className="relative" style={{ width: chipW, height: chipH, perspective: 600 }}>
        {!voted && (
          <div
            aria-label={label}
            data-empty="true"
            className="absolute inset-0 rounded-md border border-dashed border-secondary/50"
          />
        )}
        <AnimatePresence>
          {voted && (
            <motion.div
              key="chip"
              ref={scope}
              aria-label={label}
              className="absolute inset-0"
              initial={reduce ? { opacity: 0 } : { scale: 0, rotate: -20 }}
              animate={reduce ? { opacity: 1 } : { scale: 1, rotate: 0 }}
              exit={reduce
                ? { opacity: 0 }
                : { x: toCenter.x * 0.6, y: toCenter.y * 0.6, scale: 0.5, opacity: 0, transition: { duration: 0.4 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
            >
              <motion.div
                className="relative h-full w-full"
                style={{ transformStyle: 'preserve-3d' }}
                animate={reduce ? {} : { rotateY: revealed ? 180 : 0 }}
                transition={{ duration: 0.45, delay: revealed ? order * FLIP_STAGGER : 0, ease: 'easeOut' }}
              >
                {(!reduce || !revealed) && (
                  <div
                    className="absolute inset-0 flex items-center justify-center rounded-md border border-[#4a4050] bg-gradient-to-br from-[#3d3340] to-[#2a2430] text-[#d8c8d8]"
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    <VenetianMask strokeWidth={1} style={{ width: chipW * 0.55, height: chipW * 0.55 }} />
                  </div>
                )}
                {revealed && (
                  <div
                    className="absolute inset-0 flex items-center justify-center rounded-md bg-[#f2f0ef] font-inter font-semibold text-[#1a1a1a]"
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: reduce ? undefined : 'rotateY(180deg)',
                      fontSize,
                      boxShadow: glow ? `0 0 0 2px ${GLOW}, 0 0 14px ${GLOW}59` : undefined,
                    }}
                  >
                    {isCoffee
                      ? <Coffee strokeWidth={1} style={{ width: chipW * 0.55, height: chipW * 0.55 }} />
                      : String(vote)}
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <span
        data-me={me ? 'true' : undefined}
        title={name}
        className={`mt-1 w-full truncate text-center font-inter font-light ${me ? 'text-accent' : 'text-[#cfcfcf]'}`}
        style={{ fontSize: chipW < 30 ? 10 : 11 }}
      >
        {name}
      </span>
    </div>
  );
}

export function RoundTable({ snapshot, me }: { snapshot: RoomSnapshot; me?: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const height = Math.max(MIN_H, Math.min(MAX_H, width * 1.1));
  const summary = summarize(snapshot);
  const layout = layoutSeats(summary.seats.length, width, height);
  const glow = snapshot.revealed && summary.agreement;
  const { center, tableR } = layout;

  const centerText = !snapshot.revealed
    ? `${summary.seats.length - summary.waitingOn.length} / ${summary.seats.length}`
    : null;

  return (
    <div
      ref={ref}
      data-agreement={glow ? 'true' : undefined}
      className="relative w-full font-inter text-white"
      style={{ height }}
    >
      <motion.div
        data-testid="table-center"
        className="absolute flex flex-col items-center justify-center rounded-full border border-[#3a3a44]"
        style={{
          left: center.x - tableR,
          top: center.y - tableR,
          width: tableR * 2,
          height: tableR * 2,
          background: 'radial-gradient(circle, #232329, #1c1c20)',
        }}
        animate={{ boxShadow: glow ? `0 0 0 1px ${GLOW}, 0 0 28px ${GLOW}40` : '0 0 0 0 rgba(0,0,0,0)' }}
      >
        {centerText !== null && (
          <>
            <span className="text-xl font-light text-[#cfcfcf]">{centerText}</span>
            <span className="text-[10px] uppercase tracking-widest text-secondary">voted</span>
          </>
        )}
        {snapshot.revealed && summary.average !== null && (
          <>
            <span className="text-3xl font-semibold"><CountUp value={summary.average} /></span>
            <span className="text-[10px] uppercase tracking-widest text-secondary">average</span>
          </>
        )}
        {snapshot.revealed && summary.average === null && summary.mostCommonSize && (
          <>
            <span className="text-lg font-semibold">{summary.mostCommonSize}</span>
            <span className="text-[10px] uppercase tracking-widest text-secondary">most common</span>
          </>
        )}
      </motion.div>

      {summary.seats.map((name, i) => {
        const pos = layout.seats[i]!;
        return (
          <div
            key={name}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: pos.x, top: pos.y }}
          >
            <Seat
              name={name}
              vote={snapshot.users[name]}
              revealed={snapshot.revealed}
              order={i}
              me={name === me}
              glow={glow}
              chipW={layout.chipW}
              chipH={layout.chipH}
              seatW={layout.seatW}
              toCenter={{ x: center.x - pos.x, y: center.y - pos.y }}
            />
          </div>
        );
      })}

      <p role="status" className="absolute inset-x-0 bottom-2 text-center text-[11px] font-light text-secondary">
        {summary.status}
      </p>
    </div>
  );
}
