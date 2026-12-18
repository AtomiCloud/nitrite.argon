'use client';
import { useEffect, useState } from 'react';
import { BusyLayers } from '@/components/ui/button';
import { LEAVING_GUARD_MS } from '@/lib/loading';

/** Where a control that leaves the page is: idle, just pressed (repeat presses ignored), or still waiting. */
export type LeavingPhase = 'idle' | 'leaving' | 'waiting';

/**
 * Busy-until-the-page-leaves state for a control that starts a FULL-page navigation (sign-in, sign-out, the landing
 * CTA): React never sees those as transitions, so the press itself marks the control busy, and it STAYS busy until the
 * browser unloads the page. Nothing clears it on a timer.
 *  - `leaving`: just pressed. Repeat presses are ignored (a nervous double click must not start a second hop), and the
 *    control says so (`disabled` / `aria-disabled`).
 *  - `waiting`: still busy after `LEAVING_GUARD_MS`, but a press goes through again, so a navigation the user stopped
 *    (Esc, a dropped connection) can be retried instead of leaving a dead control.
 * Coming back through the back/forward cache returns it to idle.
 */
export function useLeaving(): [phase: LeavingPhase, markLeaving: () => void] {
  const [phase, setPhase] = useState<LeavingPhase>('idle');
  const [presses, setPresses] = useState(0);
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setPhase('idle');
    };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);
  useEffect(() => {
    if (presses === 0) return;
    const id = window.setTimeout(() => setPhase(p => (p === 'leaving' ? 'waiting' : p)), LEAVING_GUARD_MS);
    return () => window.clearTimeout(id);
  }, [presses]);
  return [
    phase,
    () => {
      setPhase('leaving');
      setPresses(n => n + 1);
    },
  ];
}

/** A plain left click that navigates this tab (not a new tab/window, a download or something already handled). */
export function isSameTabClick(e: {
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): boolean {
  return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * A link that leaves the page (`/sign-in`, which hops to Logto; the landing CTA), drawn as a button. Pressing it shows
 * the brand loader inside it straight away, until the next page takes over; the label stays the same width, so nothing
 * moves. Style it with `buttonVariants(...)` or your own classes. While busy it is `aria-busy`; right after the press it
 * is also `aria-disabled` and ignores a repeat press in this tab (a cmd/ctrl/middle click still opens a new tab).
 */
export function PendingLink({
  href,
  children,
  loadingLabel,
  loaderClassName,
  onClick,
  ...rest
}: Omit<React.ComponentProps<'a'>, 'href'> & {
  href: string;
  loadingLabel?: React.ReactNode;
  /** The loader's size when the link is not styled with `buttonVariants` (which sizes it like an icon). */
  loaderClassName?: string;
}) {
  const [phase, markLeaving] = useLeaving();
  const busy = phase !== 'idle';
  return (
    <a
      href={href}
      data-loading={busy ? 'true' : undefined}
      aria-busy={busy || undefined}
      aria-disabled={phase === 'leaving' || undefined}
      onClick={e => {
        const sameTab = isSameTabClick(e) && (!rest.target || rest.target === '_self');
        if (sameTab && phase === 'leaving') {
          e.preventDefault();
          return;
        }
        onClick?.(e);
        if (sameTab && !e.defaultPrevented) markLeaving();
      }}
      {...rest}
    >
      <BusyLayers busy={busy} loadingLabel={loadingLabel} loaderClassName={loaderClassName}>
        {children}
      </BusyLayers>
    </a>
  );
}
