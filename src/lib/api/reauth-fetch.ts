import { SESSION_ENDED_HEADER } from '@/lib/auth/session-ended';

/**
 * When the /api/zinc proxy says the SESSION is over (a 401 carrying SESSION_ENDED_HEADER: Logto refused the refresh
 * token, or zinc refused the bearer we sent), retrying cannot help, and most views only show a generic failure. So
 * send the browser through sign-in once: Logto's own session usually makes that silent and the visitor lands back on
 * the same page with a fresh session. A plain 401 (an anonymous visitor, an endpoint that wants sign-in) is left to
 * the caller.
 */
export function withReauth(
  doFetch: typeof fetch,
  reauth: (returnTo: string) => void,
  currentPath: () => string,
): typeof fetch {
  let started = false;
  return async (...args) => {
    const res = await doFetch(...args);
    if (res.status === 401 && res.headers.get(SESSION_ENDED_HEADER) === '1' && !started) {
      started = true;
      reauth(currentPath());
    }
    return res;
  };
}

/** Never bounce through sign-in twice within this window: a 401 that survives a fresh sign-in is not a stale session. */
export const REAUTH_COOLDOWN_MS = 60_000;
const COOLDOWN_KEY = 'argon.reauthAt';

/**
 * Wrap a sign-in starter so it cannot loop: if the last one started less than REAUTH_COOLDOWN_MS ago (kept in
 * sessionStorage, which survives the round trip through Logto), do nothing and let the caller show its error.
 */
export function reauthWithCooldown(
  start: (returnTo: string) => void,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  now: () => number = Date.now,
): (returnTo: string) => void {
  return returnTo => {
    try {
      const last = Number(storage?.getItem(COOLDOWN_KEY) ?? 0);
      if (now() - last < REAUTH_COOLDOWN_MS) return;
      storage?.setItem(COOLDOWN_KEY, String(now()));
    } catch {
      // storage blocked: still sign in once; a loop needs storage to be both blocked and a persistent 401
    }
    start(returnTo);
  };
}
