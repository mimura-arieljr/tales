export interface SeatLayout {
  seats: { x: number; y: number }[];
  center: { x: number; y: number };
  chipW: number;
  chipH: number;
  seatW: number;
  tableR: number;
}

const TOP_BAND = 24; // room caption
const BOTTOM_BAND = 28; // status line
const NAME_H = 16;
const MAX_CHIP = 44;
const MIN_CHIP = 16;
const SINGLE_RING_MAX = 12;
const MIN_TABLE_R = 28;

function ring(count: number, r: number, cx: number, cy: number, offset: number) {
  return Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + ((i + offset) * 2 * Math.PI) / count;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
}

function overlaps(seats: { x: number; y: number }[], w: number, h: number) {
  for (let i = 0; i < seats.length; i++) {
    for (let j = i + 1; j < seats.length; j++) {
      if (Math.abs(seats[i]!.x - seats[j]!.x) < w && Math.abs(seats[i]!.y - seats[j]!.y) < h) return true;
    }
  }
  return false;
}

/**
 * Seats around a round table, top first, clockwise.
 * - Up to 12 seats: one ring. From 13: two rings split by circumference, outer offset half a step.
 * - Chips shrink until nothing overlaps and every seat fits between the caption and status bands.
 */
export function layoutSeats(count: number, width: number, height: number): SeatLayout {
  const cx = width / 2;
  const usableH = height - TOP_BAND - BOTTOM_BAND;
  const cy = TOP_BAND + usableH / 2;
  let fallback: SeatLayout | null = null;

  for (let chipW = MAX_CHIP; chipW >= MIN_CHIP; chipW -= 2) {
    const chipH = Math.round(chipW * 1.35);
    const seatW = chipW + 22;
    const boxH = chipH + NAME_H;
    const outerR = Math.min(cx - seatW / 2, usableH / 2 - boxH / 2);

    let seats: { x: number; y: number }[];
    let innerR: number;
    if (count <= SINGLE_RING_MAX) {
      innerR = outerR;
      seats = ring(count, outerR, cx, cy, 0);
    } else {
      // Diagonal neighbours across rings need about sqrt(2) times the box size.
      innerR = outerR - Math.max(seatW, boxH) * Math.SQRT2 - 2;
      // Split seats in proportion to each ring's circumference.
      const inner = Math.max(1, Math.round((count * innerR) / (innerR + outerR)));
      seats = [...ring(inner, innerR, cx, cy, 0), ...ring(count - inner, outerR, cx, cy, 0.5)];
    }

    const tableR = innerR - Math.max(seatW, boxH) / 2 - 8;
    const layout = { seats, center: { x: cx, y: cy }, chipW, chipH, seatW, tableR: Math.max(tableR, MIN_TABLE_R) };
    fallback = layout;
    if (tableR >= MIN_TABLE_R && !overlaps(seats, seatW, boxH)) return layout;
  }
  return fallback!;
}
