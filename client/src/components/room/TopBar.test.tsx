import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TopBar } from './TopBar';

const props = {
  roomId: 'S2FIHX', inviteUrl: 'https://tales.example/?room=S2FIHX', name: 'Chock', revealed: false,
  onRename: vi.fn(), onNewRound: vi.fn(), onReveal: vi.fn(), onOpenSettings: vi.fn(),
};

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

describe('TopBar', () => {
  it('the room code copies the invite link and briefly says Copied', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<TopBar {...props} />);
    const btn = screen.getByRole('button', { name: /S2FIHX/ });
    expect(btn).toHaveTextContent('Copy invite link');
    await user.click(btn);
    expect(writeText).toHaveBeenCalledWith('https://tales.example/?room=S2FIHX');
    expect(btn).toHaveTextContent('Copied');
  });

  it('New round needs a second click to confirm, and the confirm expires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<TopBar {...props} />);
    await user.click(screen.getByRole('button', { name: 'New round' }));
    expect(props.onNewRound).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm new round' }));
    expect(props.onNewRound).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'New round' }));
    act(() => { vi.advanceTimersByTime(4100); });
    expect(screen.getByRole('button', { name: 'New round' })).toBeInTheDocument();
  });

  it('Reveal votes calls onReveal, and is disabled once revealed', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TopBar {...props} />);
    await user.click(screen.getByRole('button', { name: 'Reveal votes' }));
    expect(props.onReveal).toHaveBeenCalled();
    rerender(<TopBar {...props} revealed />);
    expect(screen.getByRole('button', { name: 'Reveal votes' })).toBeDisabled();
  });

  it('the name chip can be edited', async () => {
    const user = userEvent.setup();
    render(<TopBar {...props} />);
    await user.click(screen.getByRole('button', { name: 'Change your name, Chock' }));
    const field = screen.getByRole('textbox', { name: 'Your name' });
    await user.clear(field);
    await user.type(field, 'Chocky{Enter}');
    expect(props.onRename).toHaveBeenCalledWith('Chocky');
  });

  it('Settings opens settings', async () => {
    const user = userEvent.setup();
    render(<TopBar {...props} />);
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(props.onOpenSettings).toHaveBeenCalled();
  });
});
