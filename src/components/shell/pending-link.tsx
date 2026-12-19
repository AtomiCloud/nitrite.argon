'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BusyLayers, useBusyShown } from '@/components/ui/busy-layers';
import { LEAVING_GUARD_MS } from '@/lib/loading';
import { cn } from '@/lib/utils';

/** Where a control that leaves the page is: idle, just pressed (repeat presses ignored), or still waiting. */
export type LeavingPhase = 'idle' | 'leaving' | 'waiting';

/** The phase of one control (or one shared action) and how it moves on; it lives outside React so it can be shared. */
class LeavingStore {
  private phase: LeavingPhase = 'idle';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<() => void>();
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  get = (): LeavingPhase => this.phase;
  private set(next: LeavingPhase) {
    if (next === this.phase) return;
    this.phase = next;
    for (const l of this.listeners) l();
  }
  mark = () => {
    clearTimeout(this.timer);
    this.set('leaving');
    this.timer = setTimeout(() => {
      if (this.phase === 'leaving') this.set('waiting');
    }, LEAVING_GUARD_MS);
  };
  reset = () => {
    clearTimeout(this.timer);
    this.set('idle');
  };
}

/** Shared phases by name (one per page: e.g. both account sheets' Log out buttons are one action). */
const shared = new Map<string, LeavingStore>();
function sharedStore(name: string): LeavingStore {
  let store = shared.get(name);
  if (!store) shared.set(name, (store = new LeavingStore()));
  return store;
}

/**
 * Busy-until-the-page-leaves state for a control that starts a FULL-page navigation (sign-in, sign-out, the landing
 * CTA): React never sees those as transitions, so the press itself marks the control busy, and it STAYS busy until the
 * browser unloads the page. Nothing clears it on a timer.
 *  - `leaving`: just pressed. Repeat presses are ignored (a nervous double click must not start a second hop), and the
 *    control says so (`disabled` / `aria-disabled`).
 *  - `waiting`: still busy after `LEAVING_GUARD_MS`, but a press goes through again, so a navigation the user stopped
 *    (Esc, a dropped connection) can be retried instead of leaving a dead control.
 * Coming back through the back/forward cache returns it to idle. Pass `name` when several controls are one action
 * (Log out sits in the header's account sheet AND the phone tab bar's): they then share one phase, so switching
 * between them (a resize across the breakpoint) keeps the loader and the guard.
 */
export function useLeaving(name?: string): [phase: LeavingPhase, markLeaving: () => void] {
  const [own] = useState(() => new LeavingStore());
  const store = name ? sharedStore(name) : own;
  const phase = useSyncExternalStore(store.subscribe, store.get, () => 'idle' as const);
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) store.reset();
    };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, [store]);
  return [phase, store.mark];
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
 * its busy state straight away (the label slides to `loadingLabel` under a soft light, see `BusyLayers`) until the
 * next page takes over; the button keeps its width, so nothing moves. Style it with `buttonVariants(...)` or your own classes. While busy it is `aria-busy`; right after the press it
 * is also `aria-disabled` and ignores a repeat press in this tab (a cmd/ctrl/middle click still opens a new tab).
 */
export function PendingLink({
  href,
  children,
  loadingLabel,
  onClick,
  className,
  ...rest
}: Omit<React.ComponentProps<'a'>, 'href'> & {
  href: string;
  /** What is happening, as "…ing" words ("Signing in…"); a plain "Working…" when not given. */
  loadingLabel?: React.ReactNode;
}) {
  const [phase, markLeaving] = useLeaving();
  const busy = phase !== 'idle';
  const shown = useBusyShown(busy);
  return (
    <a
      href={href}
      className={cn('relative', className)}
      data-loading={shown ? 'true' : undefined}
      aria-busy={shown || undefined}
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
      <BusyLayers busy={busy} shown={shown} loadingLabel={loadingLabel}>
        {children}
      </BusyLayers>
    </a>
  );
}
