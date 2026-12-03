import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Toast from 'react-hot-toast';

vi.mock('../lib/config', async (orig) => {
  const real = await orig<typeof import('../lib/config')>();
  return { ...real, loadConfig: () => Promise.reject(new real.ConfigError('bad config')) };
});

const { Index } = await import('./Index');

beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/'); });
afterEach(() => vi.restoreAllMocks());

describe('Index', () => {
  it(`shows the "Can't reach the Tales server. Try refreshing." toast and still renders the landing when loadConfig rejects`, async () => {
    const toast = vi.spyOn(Toast, 'error');
    render(<Index />);
    expect(screen.getByRole('textbox', { name: 'Room code' })).toBeInTheDocument();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith("Can't reach the Tales server. Try refreshing.", expect.anything()),
    );
  });

  it('landing has a plain background, no animated canvas', () => {
    const { container } = render(<Index />);
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('landing matches the new design: title, tagline, create, join and footer', () => {
    render(<Index />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tales' })).toBeInTheDocument();
    expect(screen.getByText('Agile Planning.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a room' })).toBeInTheDocument();
    expect(screen.getByText('or join a room')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Room code' })).toHaveAttribute('placeholder', 'Room code');
    expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument();
    expect(screen.getByText('© 2024 Chock Mimura')).toBeInTheDocument();
  });

  it('Create a room makes a 6-character code and opens the room', async () => {
    const user = userEvent.setup();
    localStorage.setItem('tales:name', 'Chock');
    render(<Index />);
    await user.click(screen.getByRole('button', { name: 'Create a room' }));
    expect(window.location.search).toMatch(/^\?room=[A-Z0-9]{6}$/);
    expect(await screen.findByRole('button', { name: 'Reveal votes' })).toBeInTheDocument();
  });

  it('Join with a short code shows an error instead of joining', async () => {
    const user = userEvent.setup();
    const toast = vi.spyOn(Toast, 'error');
    render(<Index />);
    await user.type(screen.getByRole('textbox', { name: 'Room code' }), 'abc');
    await user.click(screen.getByRole('button', { name: 'Join' }));
    expect(toast).toHaveBeenCalledWith('Room codes are 4 to 6 letters or numbers.', expect.anything());
    expect(window.location.search).toBe('');
  });

  it('pasting an invite link into Room code keeps just the code', async () => {
    const user = userEvent.setup();
    localStorage.setItem('tales:name', 'Chock');
    render(<Index />);
    const field = screen.getByRole('textbox', { name: 'Room code' });
    await user.click(field);
    await user.paste('https://dbo06dca582w5.cloudfront.net/?room=S2FIHX');
    expect(field).toHaveValue('S2FIHX');
    await user.click(screen.getByRole('button', { name: 'Join' }));
    expect(window.location.search).toBe('?room=S2FIHX');
  });

  it('a bad ?room= in the URL shows the landing instead of a room', () => {
    window.history.replaceState(null, '', '/?room=sprint-planning');
    render(<Index />);
    expect(screen.getByRole('button', { name: 'Create a room' })).toBeInTheDocument();
  });

  it('Exit room goes back to the landing and clears the room from the URL', async () => {
    const user = userEvent.setup();
    localStorage.setItem('tales:name', 'Chock');
    window.history.replaceState(null, '', '/?room=S2FIHX');
    render(<Index />);
    await user.click(await screen.findByRole('button', { name: 'Exit room' }));
    expect(screen.getByRole('button', { name: 'Create a room' })).toBeInTheDocument();
    expect(window.location.search).toBe('');
  });

  it('an invite link (?room=CODE) opens the room and asks for a name once, saving it', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/?room=S2FIHX');
    render(<Index />);
    const field = await screen.findByRole('textbox', { name: 'Your name' });
    await user.type(field, 'Chock{Enter}');
    expect(localStorage.getItem('tales:name')).toBe('Chock');
    expect(screen.getByRole('button', { name: /S2FIHX/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change your name, Chock' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  });

  it('a saved name skips the prompt, and joining from the landing puts the room in the URL', async () => {
    const user = userEvent.setup();
    localStorage.setItem('tales:name', 'Chock');
    render(<Index />);
    await user.type(screen.getByRole('textbox', { name: 'Room code' }), 'room42{Enter}');
    expect(await screen.findByRole('button', { name: /ROOM42/ })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Your name' })).not.toBeInTheDocument();
    expect(window.location.search).toBe('?room=ROOM42');
  });
});
