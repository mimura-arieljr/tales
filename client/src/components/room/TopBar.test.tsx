import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TopBar } from './TopBar';

const props = {
  roomId: 'S2FIHX', inviteUrl: 'https://tales.example/?room=S2FIHX', name: 'Chock',
  onRename: vi.fn(), onOpenSettings: vi.fn(), onExit: vi.fn(),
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

  it('Exit room calls onExit', async () => {
    const user = userEvent.setup();
    render(<TopBar {...props} />);
    await user.click(screen.getByRole('button', { name: 'Exit room' }));
    expect(props.onExit).toHaveBeenCalled();
  });

  it('round controls are not in the top bar any more', () => {
    render(<TopBar {...props} />);
    expect(screen.queryByRole('button', { name: 'Reveal votes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New round' })).not.toBeInTheDocument();
  });
});
