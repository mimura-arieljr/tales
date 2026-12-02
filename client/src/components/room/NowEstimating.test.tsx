import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { NowEstimating } from './NowEstimating';

afterEach(() => vi.useRealTimers());

describe('NowEstimating', () => {
  it('shows the round timer, ticking each second', () => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000 + 42_000);
    render(<NowEstimating roundStartedAt={100_000} revealedAt={null} ticket={null} onSetTicket={() => true} />);
    expect(screen.getByText('Now estimating · 00:42')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText('Now estimating · 00:43')).toBeInTheDocument();
  });

  it('the timer stops at the reveal', () => {
    vi.useFakeTimers();
    vi.setSystemTime(500_000);
    render(<NowEstimating roundStartedAt={100_000} revealedAt={160_000} ticket={null} onSetTicket={() => true} />);
    expect(screen.getByText('Now estimating · 01:00')).toBeInTheDocument();
  });
});
