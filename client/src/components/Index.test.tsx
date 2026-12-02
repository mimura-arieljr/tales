import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import Toast from 'react-hot-toast';

vi.mock('./animation/Threads', () => ({ default: () => null }));
vi.mock('../lib/config', async (orig) => {
  const real = await orig<typeof import('../lib/config')>();
  return { ...real, loadConfig: () => Promise.reject(new real.ConfigError('bad config')) };
});

const { Index } = await import('./Index');

describe('Index', () => {
  it(`shows the "Can't reach the Tales server. Try refreshing." toast and still renders the landing when loadConfig rejects`, async () => {
    const toast = vi.spyOn(Toast, 'error');
    render(<Index />);
    expect(screen.getByPlaceholderText('Enter Room ID')).toBeInTheDocument();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith("Can't reach the Tales server. Try refreshing.", expect.anything()),
    );
  });
});
