import { describe, expect, it, vi } from 'vitest';
import { ConfigError, loadConfig } from './config';

const respond = (body: string, contentType: string) =>
  vi.fn().mockResolvedValue(new Response(body, { headers: { 'content-type': contentType } }));

describe('loadConfig', () => {
  it('returns the dev URL without fetching in dev', async () => {
    const f = vi.fn();
    expect(await loadConfig(f, true)).toEqual({ wsUrl: 'ws://localhost:3001' });
    expect(f).not.toHaveBeenCalled();
  });

  it('reads wsUrl from /config.json in production', async () => {
    const f = respond('{"wsUrl":"wss://abc.execute-api.ap-southeast-2.amazonaws.com/prod"}', 'application/json');
    expect(await loadConfig(f, false)).toEqual({ wsUrl: 'wss://abc.execute-api.ap-southeast-2.amazonaws.com/prod' });
    expect(f).toHaveBeenCalledWith('/config.json', { cache: 'no-store' });
  });

  it('throws ConfigError when /config.json returns HTML', async () => {
    const f = respond('<!doctype html><html></html>', 'text/html');
    await expect(loadConfig(f, false)).rejects.toBeInstanceOf(ConfigError);
  });

  it('throws ConfigError when the fetch fails', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('network'));
    await expect(loadConfig(f, false)).rejects.toBeInstanceOf(ConfigError);
  });
});
