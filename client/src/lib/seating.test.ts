import { describe, expect, it } from 'vitest';
import { layoutSeats } from './seating';

const TOP_BAND = 8;
const BOTTOM_BAND = 8;
const NAME_H = 16;

// Counts rings by grouping radii that differ by less than 1px.
function distinctRadii(seats: { x: number; y: number }[], c: { x: number; y: number }) {
  const radii = seats.map((s) => Math.hypot(s.x - c.x, s.y - c.y)).sort((a, b) => a - b);
  return radii.filter((r, i) => i === 0 || r - radii[i - 1]! >= 1).length;
}

describe('layoutSeats', () => {
  it('seat 0 can start at the bottom so the viewer sits there', () => {
    const { seats, center } = layoutSeats(8, 480, 480, 'bottom');
    expect(seats[0]!.x).toBeCloseTo(center.x);
    expect(seats[0]!.y).toBeGreaterThan(center.y);
    expect(seats[4]!.y).toBeLessThan(center.y);
  });

  const counts = [1, 5, 8, 10, 12, 16, 25];
  const sizes: [number, number][] = [[360, 520], [1280, 560]];

  for (const [w, h] of sizes) {
    for (const n of counts) {
      it(`no two seats overlap and all fit inside (${n} seats, ${w}x${h})`, () => {
        const { seats, seatW, chipH } = layoutSeats(n, w, h);
        expect(seats).toHaveLength(n);
        const boxH = chipH + NAME_H;
        const boxes = seats.map((s) => ({
          l: s.x - seatW / 2, r: s.x + seatW / 2, t: s.y - boxH / 2, b: s.y + boxH / 2,
        }));
        for (const b of boxes) {
          expect(b.l).toBeGreaterThanOrEqual(0);
          expect(b.r).toBeLessThanOrEqual(w);
          expect(b.t).toBeGreaterThanOrEqual(TOP_BAND);
          expect(b.b).toBeLessThanOrEqual(h - BOTTOM_BAND);
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!, c = boxes[j]!;
            const overlap = a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;
            expect(overlap, `seats ${i} and ${j} overlap`).toBe(false);
          }
        }
      });
    }
  }

  it('13 seats use two rings', () => {
    const { seats } = layoutSeats(13, 1280, 560);
    const { center } = layoutSeats(13, 1280, 560);
    expect(distinctRadii(seats, center)).toBe(2);
  });

  it('12 seats use one ring starting at the top', () => {
    const { seats, center } = layoutSeats(12, 1280, 560);
    expect(distinctRadii(seats, center)).toBe(1);
    expect(Math.round(seats[0]!.x)).toBe(Math.round(center.x));
    expect(seats[0]!.y).toBeLessThan(center.y);
  });
});
