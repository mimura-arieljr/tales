import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '../../../shared/protocol';
import { summarize } from './summary';

const snap = (s: Partial<RoomSnapshot>): RoomSnapshot => ({
  participants: [], users: {}, revealed: false, scale: 'fibonacci',
  ticket: null, accepted: null, roundStartedAt: null, revealedAt: null, ...s,
});

describe('summarize', () => {
  it('most likely is the median of numeric votes', () => {
    expect(summarize(snap({ users: { A: 3, B: 5, C: 8 } })).mostLikely).toBe(5);
  });

  it('an even count takes the lower middle, so it stays on the scale', () => {
    expect(summarize(snap({ users: { A: 3, B: 5, C: 8, D: 13 } })).mostLikely).toBe(5);
    expect(summarize(snap({ users: { A: 2, B: 5 } })).mostLikely).toBe(2);
  });

  it('? and coffee are ignored by the median and the spread', () => {
    const s = summarize(snap({ users: { A: 1, B: '?', C: 'coffee', D: 13 } }));
    expect(s.mostLikely).toBe(1);
    expect(s.spread).toEqual({ low: 1, high: 13 });
  });

  it('no numeric votes means no most likely value and no spread', () => {
    const s = summarize(snap({ users: { A: '?', B: 'coffee' } }));
    expect(s.mostLikely).toBeNull();
    expect(s.spread).toBeNull();
  });

  it('T-shirt rooms take the middle size in scale order', () => {
    const s = summarize(snap({ scale: 'tshirt', users: { A: 'XL-Red', B: 'S-Green', C: 'M-Yellow' } }));
    expect(s.mostLikely).toBe('M-Yellow');
    expect(s.spread).toEqual({ low: 'S-Green', high: 'XL-Red' });
  });

  it('voted count leaves out coffee but the total counts every seat', () => {
    const s = summarize(snap({ participants: ['A', 'B', 'C', 'D'], users: { A: 5, B: '?', C: 'coffee' } }));
    expect(s.votedCount).toBe(2);
    expect(s.total).toBe(4);
    expect(s.waitingOn).toEqual(['D']);
  });

  it('a voter who disconnected keeps a seat', () => {
    const s = summarize(snap({ participants: ['Ben'], users: { Ana: 5 } }));
    expect(s.seats).toEqual(['Ana', 'Ben']);
    expect(s.waitingOn).toEqual(['Ben']);
  });

  it('seats are ordered by name, with me first so I sit at the bottom', () => {
    expect(summarize(snap({ participants: ['cai', 'Ben', 'Ana'] })).seats).toEqual(['Ana', 'Ben', 'cai']);
    expect(summarize(snap({ participants: ['cai', 'Ben', 'Ana'] }), 'Ben').seats).toEqual(['Ben', 'cai', 'Ana']);
  });

  it('agreement needs two or more matching real votes', () => {
    expect(summarize(snap({ users: { A: 5, B: 5, C: 'coffee' } })).agreement).toBe(true);
    expect(summarize(snap({ users: { A: 5 } })).agreement).toBe(false);
    expect(summarize(snap({ users: { A: 5, B: '?' } })).agreement).toBe(false);
  });
});
