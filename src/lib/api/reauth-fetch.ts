import { SESSION_ENDED_HEADER } from '@/lib/auth/session-ended';

/**
 * When the /api/zinc proxy says the SESSION is over (a 401 carrying SESSION_ENDED_HEADER: Logto refused the refresh
 * token, or zinc refused the bearer we sent), retrying cannot help, and most views only show a generic failure. So
 * send the browser through sign-in once: Logto's own session usually makes that silent and the visitor lands back on
 * the same page with a fresh session. A plain 401 is left to the caller, unless this page was rendered for a signed-in
 * visitor: then there is no other way to get a 401 than a session that ended since (another request may have found it
 * out first and dropped the cookie, so this one carries no marker).
 */
export function withReauth(
  doFetch: typeof fetch,
  /** Start sign-in; false when it declined to (see reauthWithCooldown), so a later 401 may try again. */
  reauth: (returnTo: string) => boolean | void,
  currentPath: () => string,
  renderedSignedIn: () => boolean = () => signedInHint,
): typeof fetch {
  let started = false;
  return async (...args) => {
    const res = await doFetch(...args);
    const ended = res.headers.get(SESSION_ENDED_HEADER) === '1' || renderedSignedIn();
    if (res.status === 401 && ended && !started) {
      started = reauth(currentPath()) !== false;
    }
    return res;
  };
}

let signedInHint = false;
/** The shell tells the client whether this page was rendered for a signed-in visitor. */
export function setSignedInHint(signedIn: boolean): void {
  signedInHint = signedIn;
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
): (returnTo: string) => boolean {
  return returnTo => {
    try {
      const last = Number(storage?.getItem(COOLDOWN_KEY) ?? 0);
      if (now() - last < REAUTH_COOLDOWN_MS) return false;
      storage?.setItem(COOLDOWN_KEY, String(now()));
    } catch {
      // storage blocked: still sign in once; a loop needs storage to be both blocked and a persistent 401
    }
    start(returnTo);
    return true;
  };
}
