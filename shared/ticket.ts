// Ticket links are shown and opened by browsers only; the server never fetches them.

export const MAX_TICKET_URL = 2048;
export const TICKET_URL_ERROR = 'Enter a full link starting with http:// or https://';

export type TicketUrlResult = { ok: true; url: string | null } | { ok: false };

/** Validates a pasted link: http(s) only, checked with the URL constructor. Blank clears. */
export function normalizeTicketUrl(input: string): TicketUrlResult {
  const raw = input.trim();
  if (!raw) return { ok: true, url: null };
  if (raw.length > MAX_TICKET_URL) return { ok: false };
  let u: URL;
  try { u = new URL(raw); } catch { return { ok: false }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false };
  return { ok: true, url: u.href };
}

const KEY = /^[A-Z][A-Z0-9_]*-\d+$/;
const DIGITS = /^\d+$/;

/**
 * A short label for a ticket link.
 * - key: Jira ?selectedIssue, then an ABC-123 path segment, then GitHub/Azure DevOps as #123, else "Open ticket".
 * - site: hostname without "www.".
 */
export function parseTicketLink(url: string): { key: string; site: string } {
  let u: URL;
  try { u = new URL(url); } catch { return { key: 'Open ticket', site: '' }; }
  const site = u.hostname.replace(/^www\./, '');

  const selected = u.searchParams.get('selectedIssue');
  if (selected && KEY.test(selected)) return { key: selected, site };

  const parts = u.pathname.split('/').filter(Boolean).map((p) => decodeURIComponent(p));
  const keyPart = parts.find((p) => KEY.test(p));
  if (keyPart) return { key: keyPart, site };

  for (let i = 0; i < parts.length - 1; i++) {
    const next = parts[i + 1]!;
    if ((parts[i] === 'issues' || parts[i] === 'pull') && DIGITS.test(next)) return { key: `#${next}`, site };
    if (parts[i] === '_workitems' && next === 'edit' && DIGITS.test(parts[i + 2] ?? '')) return { key: `#${parts[i + 2]}`, site };
  }
  return { key: 'Open ticket', site };
}
