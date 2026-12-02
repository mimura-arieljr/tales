import { describe, expect, it } from 'vitest';
import { CARD_H, CARD_W, FAN_STEP, LIFT, fanLayout, formatElapsed } from './fan';

describe('fanLayout', () => {
  it('cards are 84x120, overlapped by 18px, and lift 34px when selected', () => {
    expect([CARD_W, CARD_H, FAN_STEP, LIFT]).toEqual([84, 120, 66, 34]);
  });

  it('spreads from the center, 5 degrees per step, dropping quadratically toward the edges', () => {
    const cards = fanLayout(5);
    expect(cards.map((c) => c.x)).toEqual([-132, -66, 0, 66, 132]);
    expect(cards.map((c) => c.rotate)).toEqual([-10, -5, 0, 5, 10]);
    expect(cards[2]!.y).toBe(0);
    expect(cards[1]!.y).toBeGreaterThan(0);
    expect(cards[0]!.y).toBeCloseTo(cards[1]!.y * 4);
    expect(cards[0]!.y).toBe(cards[4]!.y);
  });

  it('an even count straddles the center', () => {
    expect(fanLayout(2).map((c) => c.x)).toEqual([-33, 33]);
  });
});

describe('formatElapsed', () => {
  it('shows mm:ss and never goes negative', () => {
    expect(formatElapsed(42_000)).toBe('00:42');
    expect(formatElapsed(65_500)).toBe('01:05');
    expect(formatElapsed(-3000)).toBe('00:00');
  });
});
