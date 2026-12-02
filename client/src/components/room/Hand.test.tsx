import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scaleCards } from '../../../../shared/protocol';
import { Hand } from './Hand';

const cards = scaleCards('fibonacci');

afterEach(() => vi.unstubAllGlobals());

describe('Hand', () => {
  it('has the 0 to 21, ? and coffee cards', () => {
    render(<Hand cards={cards} selected={undefined} locked={false} onVote={vi.fn()} />);
    for (const v of ['0', '1', '2', '3', '5', '8', '13', '21', '?']) {
      expect(screen.getByRole('button', { name: `Vote ${v}` })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Skip this vote (coffee)' })).toBeInTheDocument();
  });

  it('tapping a card votes at once and marks it selected', async () => {
    const user = userEvent.setup();
    const onVote = vi.fn();
    const { rerender } = render(<Hand cards={cards} selected={undefined} locked={false} onVote={onVote} />);
    await user.click(screen.getByRole('button', { name: 'Vote 8' }));
    expect(onVote).toHaveBeenCalledWith(8);
    rerender(<Hand cards={cards} selected={8} locked={false} onVote={onVote} />);
    expect(screen.getByRole('button', { name: 'Vote 8' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Vote 5' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Tap a card to vote. You can change it until the reveal.')).toBeInTheDocument();
  });

  it('after the reveal the hand is locked and says so', async () => {
    const user = userEvent.setup();
    const onVote = vi.fn();
    render(<Hand cards={cards} selected={5} locked onVote={onVote} />);
    expect(screen.getByRole('button', { name: 'Vote 8' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Vote 8' }));
    expect(onVote).not.toHaveBeenCalled();
    expect(screen.getByText(/votes are revealed/i)).toBeInTheDocument();
  });

  it('wide screens fan the cards; narrow screens use a grid', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('min-width'), media: q, addEventListener() {}, removeEventListener() {} }));
    const { unmount } = render(<Hand cards={cards} selected={undefined} locked={false} onVote={vi.fn()} />);
    expect(screen.getByTestId('hand')).toHaveAttribute('data-layout', 'fan');
    // clip, not hidden: a hidden box scrolls when a card takes focus, shifting the whole fan.
    expect(screen.getByTestId('hand')).toHaveClass('overflow-clip');
    expect(screen.getByTestId('hand')).not.toHaveClass('overflow-hidden');
    unmount();
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    render(<Hand cards={cards} selected={undefined} locked={false} onVote={vi.fn()} />);
    expect(screen.getByTestId('hand')).toHaveAttribute('data-layout', 'grid');
  });
});
