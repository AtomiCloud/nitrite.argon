import LogtoClient from '@logto/next/edge';
import { decodeJwt } from 'jose';
import type { LogtoNextConfig } from '@logto/next';

/**
 * Refreshing the Logto session BEFORE a page renders, where the new tokens can be written to the cookie.
 *
 * Why this exists: the session lives in one encrypted cookie that holds the access token (1h) and the refresh token.
 * A React Server Component can refresh an expired access token but cannot save it, so the cookie keeps the OLD
 * refresh token. Logto rotates a refresh token once it is 70% through its life (14 days by default) and treats a
 * rotated one as "used": it stays valid for 3 seconds, after that presenting it revokes the whole grant. A render
 * that refreshed without saving, followed a few seconds later (a phone on a slow link) by the next request with the
 * same old cookie, signed the visitor out. The proxy (src/proxy.ts) calls this first, so every later request in the
 * same round trip already carries the new refresh token.
 *
 * No `server-only` import: the proxy bundle loads this file.
 */

export type RefreshOutcome =
  /** Nothing to do: no session, or the access token is still good. */
  | { kind: 'none' }
  /** Tokens were refreshed: these `Set-Cookie` lines persist them (the last one for the session cookie wins). */
  | { kind: 'fresh'; setCookie: string[] }
  /** Logto refused the refresh token (revoked, expired, already used): the session is over. */
  | { kind: 'dead' }
  /** Logto could not be asked (network, 5xx): leave the cookie as it is and let the next request try. */
  | { kind: 'error' };

/** The cookie the Logto SDK keeps the whole session in (mirrors @logto/next's `logto_<appId>`). */
export function sessionCookieName(config: Pick<LogtoNextConfig, 'appId'>): string {
  return `logto_${config.appId}`;
}

function isRefreshRefused(error: unknown): boolean {
  // Logto answers a revoked, expired or reused refresh token with {code: 'oidc.invalid_grant', error: 'invalid_grant'},
  // which the SDK raises as a LogtoRequestError (code) or, for a plain OIDC body, a LogtoError carrying it (data.error)
  const e = error as { code?: unknown; data?: { error?: unknown } } | null;
  return e?.code === 'oidc.invalid_grant' || e?.code === 'invalid_grant' || e?.data?.error === 'invalid_grant';
}

/** Renew an access token that has less than this left, so it cannot run out between the proxy and the render. */
const EXPIRY_MARGIN_SEC = 90;

function expiresWithin(jwt: string, seconds: number, nowSec = Date.now() / 1000): boolean {
  try {
    const exp = decodeJwt(jwt).exp;
    return typeof exp === 'number' && exp - nowSec < seconds;
  } catch {
    return false; // not a JWT: nothing to measure
  }
}

/** Refresh the access token for `resource` when the cookie's copy has expired, collecting the cookie writes. */
export async function refreshSession(
  headers: Headers,
  config: LogtoNextConfig,
  resource: string,
): Promise<RefreshOutcome> {
  if (!headers.get('cookie')?.includes(`${sessionCookieName(config)}=`)) return { kind: 'none' };
  const client = new LogtoClient(config);
  const { nodeClient, headers: out } = await client.createNodeClientFromEdgeRequest({ headers } as Request);
  try {
    const token = await nodeClient.getAccessToken(resource);
    // About to expire mid-render? Renew now, while the cookie can still be written: a server component that finds
    // it expired would refresh without being able to save the result.
    if (expiresWithin(token, EXPIRY_MARGIN_SEC)) {
      await nodeClient.clearAccessToken();
      await nodeClient.getAccessToken(resource);
    }
  } catch (error) {
    if (isRefreshRefused(error)) return { kind: 'dead' };
    // `not_authenticated` (a half-made session, e.g. mid sign-in) is not ours to touch; anything else is a blip
    return (error as { code?: unknown } | null)?.code === 'not_authenticated' ? { kind: 'none' } : { kind: 'error' };
  }
  const setCookie = out.getSetCookie();
  return setCookie.length > 0 ? { kind: 'fresh', setCookie } : { kind: 'none' };
}

interface Flight {
  /** When the refresh finished (null while it is still running: a slow one must never be evicted and repeated). */
  settledAt: number | null;
  outcome: Promise<RefreshOutcome>;
}

/** How long a finished refresh answers requests that still carry the cookie it replaced. */
const KEEP_MS = 20_000;
const flights = new Map<string, Flight>();

/**
 * One refresh per session cookie value. A page load fires several requests at once (document, RSC prefetches,
 * API calls, a second tab) that all carry the same cookie; each refreshing on its own would burn the rotated token.
 * They share the first one's result, kept for KEEP_MS for the stragglers. Failures and no-ops are not kept, so a
 * blip is retried by the next request. Per process: another replica falls back on Logto's own 3 second leeway (the
 * chart runs ONE replica; a rolling deploy overlaps two for a moment, which that leeway covers).
 */
export function refreshOnce(
  key: string,
  run: () => Promise<RefreshOutcome>,
  now: () => number = Date.now,
): Promise<RefreshOutcome> {
  const t = now();
  for (const [k, f] of flights) if (f.settledAt != null && t - f.settledAt > KEEP_MS) flights.delete(k);
  const existing = flights.get(key);
  if (existing) return existing.outcome;
  const outcome = run().catch((): RefreshOutcome => ({ kind: 'error' }));
  const flight: Flight = { settledAt: null, outcome };
  flights.set(key, flight);
  void outcome.then(o => {
    if (o.kind === 'none' || o.kind === 'error') {
      if (flights.get(key) === flight) flights.delete(key);
    } else {
      flight.settledAt = now();
    }
  });
  return outcome;
}

/** Test seam. */
export function resetRefreshFlights(): void {
  flights.clear();
}

/** The value of cookie `name` in the LAST `Set-Cookie` line that sets it (still percent-encoded), or null. */
export function setCookieValue(lines: readonly string[], name: string): string | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const first = lines[i].split(';', 1)[0];
    const eq = first.indexOf('=');
    if (eq > 0 && first.slice(0, eq).trim() === name) return first.slice(eq + 1).trim();
  }
  return null;
}
