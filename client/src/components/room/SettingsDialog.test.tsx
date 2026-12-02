import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsDialog } from './SettingsDialog';

describe('SettingsDialog', () => {
  it('defaults to story points, and applies a new scale only on Save', async () => {
    const user = userEvent.setup();
    const onScale = vi.fn();
    const onClose = vi.fn();
    render(<SettingsDialog open scale="fibonacci" onScale={onScale} onClose={onClose} />);
    expect(screen.getByRole('radio', { name: /story points/i })).toBeChecked();
    expect(screen.getByText('Changing the scale starts a new round for everyone.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /t-shirt sizes/i }));
    expect(onScale).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onScale).toHaveBeenCalledWith('tshirt');
    expect(onClose).toHaveBeenCalled();
  });

  it('saving the same scale changes nothing', async () => {
    const user = userEvent.setup();
    const onScale = vi.fn();
    render(<SettingsDialog open scale="fibonacci" onScale={onScale} onClose={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onScale).not.toHaveBeenCalled();
  });
});
