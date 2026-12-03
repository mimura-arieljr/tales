import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoundActions } from './RoundActions';

const props = { revealed: false, onNewRound: vi.fn(), onReveal: vi.fn() };

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

describe('RoundActions', () => {
  it('New round needs a second click, warns that it resets everyone, and the confirm expires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RoundActions {...props} />);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New round' }));
    expect(props.onNewRound).not.toHaveBeenCalled();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Starts a new round for everyone and clears all votes.');
    await user.click(screen.getByRole('button', { name: 'Confirm new round' }));
    expect(props.onNewRound).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New round' }));
    act(() => { vi.advanceTimersByTime(4100); });
    expect(screen.getByRole('button', { name: 'New round' })).toBeInTheDocument();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('Reveal votes calls onReveal, and is disabled once revealed', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<RoundActions {...props} />);
    await user.click(screen.getByRole('button', { name: 'Reveal votes' }));
    expect(props.onReveal).toHaveBeenCalled();
    rerender(<RoundActions {...props} revealed />);
    expect(screen.getByRole('button', { name: 'Reveal votes' })).toBeDisabled();
  });
});
