'use client';
import * as React from 'react';
import { BrandLoader } from '@/components/brand/brand-loader';
import { useLoaderGate } from '@/hooks/use-loader-gate';
import { cn } from '@/lib/utils';

/**
 * The busy content: the loader takes the leading icon's place, so a first child that is an icon (an <svg> or a
 * component such as a lucide icon) is dropped; a trailing icon stays.
 */
function withoutLeadingIcon(children: React.ReactNode): React.ReactNode {
  const kids = React.Children.toArray(children);
  const first = kids[0];
  const isIcon = React.isValidElement(first) && (first.type === 'svg' || typeof first.type !== 'string');
  return isIcon ? kids.slice(1) : kids;
}

/** One of the two stacked states of a loading-capable button. */
const LAYER = 'col-start-1 row-start-1 inline-flex items-center justify-center gap-[inherit]';

/**
 * The idle and busy content of a loading-capable control, stacked in one grid cell so it is as wide as the wider of
 * the two and never moves its neighbours. Busy shows the brand loader in place of the leading icon, debounced (it
 * appears only if the wait lasts ~300ms, then stays at least ~400ms). Used by `Button`
 * and by links drawn as buttons that leave the page (`PendingLink`: sign-in, the landing CTA).
 */
export function BusyLayers({
  busy,
  loadingLabel,
  loaderClassName,
  delay,
  children,
}: {
  busy: boolean;
  /** ms of busy before the loader shows (default ~300, src/lib/loading.ts); 0 = on the press */
  delay?: number;
  loadingLabel?: React.ReactNode;
  /** Size for the loader where no `[&_svg]:size-*` rule sizes it (a link with its own classes). */
  loaderClassName?: string;
  children: React.ReactNode;
}) {
  // busy (disabled, aria-busy) is the caller's at once; only the visible swap to the loader is debounced
  const shown = useLoaderGate(busy, delay);
  return (
    <span className="inline-grid items-center justify-items-center gap-[inherit]">
      <span
        data-slot="button-idle"
        aria-hidden={shown || undefined}
        inert={shown}
        className={cn(LAYER, shown && 'invisible')}
      >
        {children}
      </span>
      <span
        data-slot="button-busy"
        aria-hidden={!shown || undefined}
        inert={!shown}
        className={cn(LAYER, !shown && 'invisible')}
      >
        <BrandLoader data-slot="button-spinner" className={loaderClassName} />
        {loadingLabel ?? withoutLeadingIcon(children)}
      </span>
    </span>
  );
}
