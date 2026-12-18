'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { deadlineFor, isLive, monoNow } from './logic';
import type { BookingAccess, PayoutAccess, RevealBundle } from './model';

/**
 * Where revealed personal data lives: React state, in memory, nowhere else. Never localStorage, sessionStorage,
 * the URL or any cache. A reveal is dropped
 *  - when its server-set lifetime ends (counted from the moment the request left, so a slow answer can never
 *    outlive the server's five minutes; an answer that is already over is discarded),
 *  - when the route OR its query changes (the screen the staff member revealed on is gone),
 *  - when the tab is hidden, the page is hidden or restored from the back-forward cache, and
 *  - when staff tap "Hide details".
 * Every drop bumps a generation: an answer still in flight when that happens belongs to the old generation and is
 * discarded on arrival, so it can never put data back on a screen that was just masked.
 * Reloading the page drops everything too, so a reveal can never come back from a previous visit.
 *
 * Three kinds live here, all with the same rules: a whole user (typed-username reveal), one booking (scoped
 * access for a staff task) and one withdrawal's payout number (scoped access while a manual payout is due).
 */
type Value =
  | { kind: 'user'; userId: string; bundle: RevealBundle }
  | { kind: 'booking'; userId: string; access: BookingAccess }
  | { kind: 'payout'; userId: string; access: PayoutAccess };

interface Active {
  value: Value;
  /** monotonic instant it re-masks: when the request LEFT + the server's own lifetime (clock-skew safe) */
  until: number;
}

/** Taken when a request leaves; handed back with its answer so a late or stale answer can be refused. */
export interface Ticket {
  gen: number;
  startedAt: number;
}
export type PutResult = 'ok' | 'stale' | 'expired';

interface State {
  /** the route these reveals belong to: another route = nothing is revealed */
  path: string;
  /** bumped on every drop: an answer from an older generation is refused */
  gen: number;
  /** keyed `user:<id>`, `booking:<id>`, `payout:<id>` */
  reveals: Record<string, Active>;
}

interface Reveals {
  /** the unmasked bundle of this user, while it is valid */
  get: (userId: string | null | undefined) => RevealBundle | null;
  getBooking: (bookingId: string) => BookingAccess | null;
  getPayout: (withdrawalId: string) => PayoutAccess | null;
  /** call as the request leaves; pass the ticket to put* with the answer */
  begin: () => Ticket;
  put: (bundle: RevealBundle, t: Ticket) => PutResult;
  putBooking: (access: BookingAccess, t: Ticket) => PutResult;
  putPayout: (access: PayoutAccess, t: Ticket) => PutResult;
  /** drops everything revealed for this user (the reveal, their bookings, their payouts) */
  hide: (userId: string) => void;
  hideAll: () => void;
  /** the customers with something revealed, soonest-to-expire first */
  live: { userId: string; until: number }[];
}

/** the monotonic clock, read at call time (a render-time read of a clock is flagged as impure) */
const nowMs = () => monoNow();

const NONE_REVEALS: Record<string, Active> = {};
const NONE: Reveals = {
  get: () => null,
  getBooking: () => null,
  getPayout: () => null,
  begin: () => ({ gen: 0, startedAt: 0 }),
  put: () => 'stale',
  putBooking: () => 'stale',
  putPayout: () => 'stale',
  hide: () => {},
  hideAll: () => {},
  live: [],
};
const Ctx = createContext<Reveals>(NONE);

/** Reports the query string (it needs Suspense) so a query-only navigation drops the reveals before paint. */
function SearchWatcher({ onKey }: { onKey: (k: string) => void }) {
  const key = useSearchParams().toString();
  useLayoutEffect(() => onKey(key), [key, onKey]);
  return null;
}

export function PiiRevealProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<State>({ path: pathname, gen: 0, reveals: {} });
  const genRef = useRef(0);
  const searchRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    genRef.current = state.gen;
  }, [state.gen]);

  const reset = useCallback(() => setState(s => ({ ...s, gen: s.gen + 1, reveals: {} })), []);
  // drops every grant whose monotonic deadline has passed; a no-op (same state) when none has
  const prune = useCallback(
    () =>
      setState(s => {
        const keep = Object.entries(s.reveals).filter(([, a]) => isLive(a.until, monoNow()));
        return keep.length === Object.keys(s.reveals).length ? s : { ...s, reveals: Object.fromEntries(keep) };
      }),
    [],
  );

  // A reveal belongs to the route it was made on: leave the route and it is dropped for good (coming back to the
  // same route later shows everything masked again). Adjusting state while rendering is React's own pattern for
  // "state that follows a prop"; it re-renders at once, before anything unmasked can paint on the new route.
  if (state.path !== pathname) setState({ path: pathname, gen: state.gen + 1, reveals: {} });
  const reveals = state.path === pathname ? state.reveals : NONE_REVEALS;

  // the same route with another query is another screen: drop before paint
  const onSearch = useCallback(
    (k: string) => {
      if (searchRef.current !== null && searchRef.current !== k) reset();
      searchRef.current = k;
    },
    [reset],
  );

  // hidden tab, hidden page, or a page restored from the back-forward cache: nothing stays revealed
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') reset();
      else prune();
    };
    // a throttled or frozen timer may not have fired: coming back to the tab re-checks every deadline at once
    const onFocus = () => prune();
    const onPageHide = () => reset();
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) reset();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [reset, prune]);

  const next = Object.values(reveals).reduce<number | null>((m, a) => (m === null || a.until < m ? a.until : m), null);
  useEffect(() => {
    if (next === null) return;
    // wake exactly at the soonest deadline; a one-second sweep backs it up (a throttled timer, a re-render, a clock
    // that jumped): whatever is over is dropped from state, so nothing depends on a single timer firing
    const timer = setTimeout(prune, Math.max(0, next - monoNow()));
    const sweep = setInterval(prune, 1000);
    return () => {
      clearTimeout(timer);
      clearInterval(sweep);
    };
  }, [next, prune]);

  const begin = useCallback((): Ticket => ({ gen: genRef.current, startedAt: monoNow() }), []);

  const add = useCallback(
    (key: string, value: Value, ttlMs: number, t: Ticket): PutResult => {
      // refused: the screen was masked, navigated or hidden since the request left
      if (t.gen !== genRef.current || document.visibilityState === 'hidden') return 'stale';
      // counted from when the request LEFT (the grant was made at or after that), never from when it arrived
      // (monotonic: a system clock that steps back changes nothing)
      const until = deadlineFor(t.startedAt, ttlMs);
      if (!isLive(until, monoNow())) return 'expired';
      setState(s =>
        s.gen !== t.gen
          ? s
          : { ...s, path: pathname, reveals: { ...(s.path === pathname ? s.reveals : {}), [key]: { value, until } } },
      );
      return 'ok';
    },
    [pathname],
  );
  const put = useCallback(
    (bundle: RevealBundle, t: Ticket) =>
      add(`user:${bundle.subjectUserId}`, { kind: 'user', userId: bundle.subjectUserId, bundle }, bundle.ttlMs, t),
    [add],
  );
  const putBooking = useCallback(
    (access: BookingAccess, t: Ticket) =>
      add(`booking:${access.bookingId}`, { kind: 'booking', userId: access.userId, access }, access.ttlMs, t),
    [add],
  );
  const putPayout = useCallback(
    (access: PayoutAccess, t: Ticket) =>
      add(`payout:${access.withdrawalId}`, { kind: 'payout', userId: access.userId, access }, access.ttlMs, t),
    [add],
  );
  const hide = useCallback(
    (userId: string) =>
      setState(s => ({
        ...s,
        gen: s.gen + 1,
        reveals: Object.fromEntries(Object.entries(s.reveals).filter(([, a]) => a.value.userId !== userId)),
      })),
    [],
  );
  const hideAll = reset;

  const value = useMemo<Reveals>(() => {
    // every read re-checks the clock: an expired grant is never handed out, even before its timer has fired
    const alive = (a: Active | undefined) => (a && isLive(a.until, nowMs()) ? a.value : undefined);
    const live = new Map<string, number>();
    for (const a of Object.values(reveals)) {
      if (!alive(a)) continue;
      const seen = live.get(a.value.userId);
      if (seen === undefined || a.until < seen) live.set(a.value.userId, a.until);
    }
    return {
      get: userId => {
        const v = userId ? alive(reveals[`user:${userId}`]) : undefined;
        return v?.kind === 'user' ? v.bundle : null;
      },
      getBooking: id => {
        const v = alive(reveals[`booking:${id}`]);
        return v?.kind === 'booking' ? v.access : null;
      },
      getPayout: id => {
        const v = alive(reveals[`payout:${id}`]);
        return v?.kind === 'payout' ? v.access : null;
      },
      begin,
      put,
      putBooking,
      putPayout,
      hide,
      hideAll,
      live: [...live].map(([userId, until]) => ({ userId, until })).sort((a, b) => a.until - b.until),
    };
  }, [reveals, begin, put, putBooking, putPayout, hide, hideAll]);

  return (
    <Ctx.Provider value={value}>
      <Suspense fallback={null}>
        <SearchWatcher onKey={onSearch} />
      </Suspense>
      {children}
    </Ctx.Provider>
  );
}

export function useReveals(): Reveals {
  return useContext(Ctx);
}

/** The unmasked bundle of this user while it is valid, else null (everything stays masked). */
export function useRevealed(userId: string | null | undefined): RevealBundle | null {
  return useContext(Ctx).get(userId);
}
