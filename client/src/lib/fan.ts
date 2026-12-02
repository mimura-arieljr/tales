export const CARD_W = 84;
export const CARD_H = 120;
const OVERLAP = 18;
export const FAN_STEP = CARD_W - OVERLAP;
export const LIFT = 34;
const DEG_PER_STEP = 5;
const DROP = 2.5; // px per step squared

/** Offset, rotation and edge drop for each card in a fanned hand, measured from the center card. */
export function fanLayout(count: number): { x: number; y: number; rotate: number }[] {
  const mid = (count - 1) / 2;
  return Array.from({ length: count }, (_, i) => {
    const d = i - mid;
    return { x: d * FAN_STEP, y: DROP * d * d, rotate: d * DEG_PER_STEP };
  });
}

/** Round timer label, mm:ss. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
