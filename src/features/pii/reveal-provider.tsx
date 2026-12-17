'use client';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { BookingAccess, PayoutAccess, RevealBundle } from './model';

/**
 * Where revealed personal data lives: React state, in memory, nowhere else. Never localStorage, sessionStorage,
 * the URL or any cache. A reveal is dropped
 *  - when its server-set lifetime ends (`expiresAt`),
 *  - when the route changes (the page the staff member revealed on is gone), and
 *  - when staff tap "Hide details".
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
  /** local clock instant it re-masks: when it arrived + the server's own lifetime (clock-skew safe) */
  until: number;
}

interface State {
  /** the route these reveals belong to: another route = nothing is revealed */
  path: string;
  /** keyed `user:<id>`, `booking:<id>`, `payout:<id>` */
  reveals: Record<string, Active>;
}

interface Reveals {
  /** the unmasked bundle of this user, while it is valid */
  get: (userId: string | null | undefined) => RevealBundle | null;
  getBooking: (bookingId: string) => BookingAccess | null;
  getPayout: (withdrawalId: string) => PayoutAccess | null;
  put: (bundle: RevealBundle) => void;
  putBooking: (access: BookingAccess) => void;
  putPayout: (access: PayoutAccess) => void;
  /** drops everything revealed for this user (the reveal, their bookings, their payouts) */
  hide: (userId: string) => void;
  hideAll: () => void;
  /** the customers with something revealed, soonest-to-expire first */
  live: { userId: string; until: number }[];
}

const NONE_REVEALS: Record<string, Active> = {};
const NONE: Reveals = {
  get: () => null,
  getBooking: () => null,
  getPayout: () => null,
  put: () => {},
  putBooking: () => {},
  putPayout: () => {},
  hide: () => {},
  hideAll: () => {},
  live: [],
};
const Ctx = createContext<Reveals>(NONE);

export function PiiRevealProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<State>({ path: pathname, reveals: {} });

  // A reveal belongs to the route it was made on: leave the route and it is dropped for good (coming back to the
  // same route later shows everything masked again). Adjusting state while rendering is React's own pattern for
  // "state that follows a prop"; it re-renders at once, before anything unmasked can paint on the new route.
  if (state.path !== pathname) setState({ path: pathname, reveals: {} });
  const reveals = state.path === pathname ? state.reveals : NONE_REVEALS;

  const next = Object.values(reveals).reduce<number | null>((m, a) => (m === null || a.until < m ? a.until : m), null);
  useEffect(() => {
    if (next === null) return;
    // wake at the soonest expiry and drop whatever is over; each drop re-runs this for the next one
    const timer = setTimeout(
      () =>
        setState(s => ({
          ...s,
          reveals: Object.fromEntries(Object.entries(s.reveals).filter(([, a]) => a.until > Date.now())),
        })),
      Math.max(0, next - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [next]);

  const add = useCallback(
    (key: string, value: Value, ttlMs: number) =>
      setState(s => ({
        path: pathname,
        reveals: { ...(s.path === pathname ? s.reveals : {}), [key]: { value, until: Date.now() + ttlMs } },
      })),
    [pathname],
  );
  const put = useCallback(
    (bundle: RevealBundle) =>
      add(`user:${bundle.subjectUserId}`, { kind: 'user', userId: bundle.subjectUserId, bundle }, bundle.ttlMs),
    [add],
  );
  const putBooking = useCallback(
    (access: BookingAccess) =>
      add(`booking:${access.bookingId}`, { kind: 'booking', userId: access.userId, access }, access.ttlMs),
    [add],
  );
  const putPayout = useCallback(
    (access: PayoutAccess) =>
      add(`payout:${access.withdrawalId}`, { kind: 'payout', userId: access.userId, access }, access.ttlMs),
    [add],
  );
  const hide = useCallback(
    (userId: string) =>
      setState(s => ({
        ...s,
        reveals: Object.fromEntries(Object.entries(s.reveals).filter(([, a]) => a.value.userId !== userId)),
      })),
    [],
  );
  const hideAll = useCallback(() => setState(s => ({ ...s, reveals: {} })), []);

  const value = useMemo<Reveals>(() => {
    const live = new Map<string, number>();
    for (const a of Object.values(reveals)) {
      const seen = live.get(a.value.userId);
      if (seen === undefined || a.until < seen) live.set(a.value.userId, a.until);
    }
    return {
      get: userId => {
        const v = userId ? reveals[`user:${userId}`]?.value : undefined;
        return v?.kind === 'user' ? v.bundle : null;
      },
      getBooking: id => {
        const v = reveals[`booking:${id}`]?.value;
        return v?.kind === 'booking' ? v.access : null;
      },
      getPayout: id => {
        const v = reveals[`payout:${id}`]?.value;
        return v?.kind === 'payout' ? v.access : null;
      },
      put,
      putBooking,
      putPayout,
      hide,
      hideAll,
      live: [...live].map(([userId, until]) => ({ userId, until })).sort((a, b) => a.until - b.until),
    };
  }, [reveals, put, putBooking, putPayout, hide, hideAll]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReveals(): Reveals {
  return useContext(Ctx);
}

/** The unmasked bundle of this user while it is valid, else null (everything stays masked). */
export function useRevealed(userId: string | null | undefined): RevealBundle | null {
  return useContext(Ctx).get(userId);
}
