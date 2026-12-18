'use client';
import { useEffect, useState } from 'react';
import { BusyLayers } from '@/components/ui/button';
import { PROGRESS_SAFETY_MS } from '@/lib/loading';

/**
 * Busy-until-the-page-leaves state for a control that starts a FULL-page navigation (sign-in, sign-out, the landing
 * CTA): React never sees those as transitions, so the press itself marks the control busy until the browser unloads
 * the page. Coming back through the back/forward cache clears it, and so does a safety timer (a navigation the user
 * stopped with Esc must not leave a control stuck busy).
 */
export function useLeaving(): [leaving: boolean, markLeaving: () => void] {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setLeaving(false);
    };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => setLeaving(false), PROGRESS_SAFETY_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);
  return [leaving, () => setLeaving(true)];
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
 * moves. Style it with `buttonVariants(...)` or your own classes. While busy it is `aria-busy` and ignores more
 * presses (a second sign-in redirect would only restart the hop).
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
  const [leaving, markLeaving] = useLeaving();
  return (
    <a
      href={href}
      data-loading={leaving ? 'true' : undefined}
      aria-busy={leaving || undefined}
      onClick={e => {
        if (leaving) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
        if (isSameTabClick(e) && (!rest.target || rest.target === '_self')) markLeaving();
      }}
      {...rest}
    >
      <BusyLayers busy={leaving} loadingLabel={loadingLabel} loaderClassName={loaderClassName}>
        {children}
      </BusyLayers>
    </a>
  );
}
