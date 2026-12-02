export class ConfigError extends Error {}

export interface AppConfig {
  wsUrl: string;
}

/**
 * Dev: local dev server (or VITE_WS_URL).
 * Prod: /config.json written by CDK at deploy time.
 */
export async function loadConfig(
  fetchImpl: typeof fetch = fetch,
  dev: boolean = import.meta.env.DEV,
): Promise<AppConfig> {
  if (dev) return { wsUrl: import.meta.env.VITE_WS_URL ?? 'ws://localhost:3001' };
  try {
    const res = await fetchImpl('/config.json', { cache: 'no-store' });
    const body: unknown = await res.json();
    const wsUrl = (body as Partial<AppConfig> | null)?.wsUrl;
    if (!res.ok || typeof wsUrl !== 'string') throw new ConfigError('config.json has no wsUrl');
    return { wsUrl };
  } catch (err) {
    throw err instanceof ConfigError ? err : new ConfigError(`Could not load config.json: ${String(err)}`);
  }
}
