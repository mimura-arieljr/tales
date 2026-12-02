import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '../../../shared/protocol';
import { summarize } from './summary';

const snap = (s: Partial<RoomSnapshot>): RoomSnapshot => ({ participants: [], users: {}, revealed: false, ...s });

describe('summarize', () => {
  it('status before reveal', () => {
    expect(summarize(snap({ participants: ['Ana', 'Ben', 'Cai'], users: { Ana: 5 } })).status)
      .toBe('Waiting on Ben, Cai');
    expect(summarize(snap({ participants: ['Ana', 'Ben', 'Cai'], users: { Ana: 5, Ben: 3, Cai: 'coffee' } })).status)
      .toBe('Everyone has voted');
    expect(summarize(snap({})).status).toBe('Enter your name to take a seat');
  });

  it('status after reveal with numbers', () => {
    const users = { a: 5, b: 5, c: 8, d: 3, e: 5, f: 8, g: 5, h: 8, i: 'coffee', j: 'coffee' };
    const s = summarize(snap({ participants: Object.keys(users), users, revealed: true }));
    expect(s.average).toBe(5.9);
    expect(s.voteCount).toBe(8);
    expect(s.coffeeCount).toBe(2);
    expect(s.status).toBe('8 votes, average 5.9, 2 coffee');

    const noCoffee = summarize(snap({ users: { a: 5, b: 8 }, revealed: true }));
    expect(noCoffee.status).toBe('2 votes, average 6.5');
  });

  it('T-shirt round', () => {
    const s = summarize(snap({ users: { a: 'M-Green', b: 'M-Green', c: 'L-Red' }, revealed: true }));
    expect(s.average).toBeNull();
    expect(s.mostCommonSize).toBe('M-Green');
    expect(s.status).toBe('3 votes, mostly M-Green');
  });

  it('agreement', () => {
    expect(summarize(snap({ users: { Ana: 5, Ben: '5', Dee: 'coffee' } })).agreement).toBe(true);
    expect(summarize(snap({ users: { Ana: 5 } })).agreement).toBe(false);
    expect(summarize(snap({ users: { Ana: 5, Ben: 8 } })).agreement).toBe(false);
  });

  it('a voter who disconnected keeps a seat', () => {
    const s = summarize(snap({ participants: ['Ben'], users: { Ana: 5 } }));
    expect(s.seats).toEqual(['Ana', 'Ben']);
    expect(s.waitingOn).toEqual(['Ben']);
  });

  it('seats are ordered by name, not by connection order', () => {
    expect(summarize(snap({ participants: ['cai', 'Ben', 'Ana'] })).seats).toEqual(['Ana', 'Ben', 'cai']);
  });

  it('a single vote reports singular', () => {
    expect(summarize(snap({ users: { Ana: 5 }, revealed: true })).status).toBe('1 vote, average 5');
  });

  it('everyone on coffee', () => {
    expect(summarize(snap({ users: { Ana: 'coffee' }, revealed: true })).status).toBe('No votes, 1 coffee');
  });
});
