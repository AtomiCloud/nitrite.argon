'use client';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { useLoaderGate } from '@/hooks/use-loader-gate';
import { cn } from '@/lib/utils';

/** Only icons, no words (an icon button such as "refresh"): there is no room for busy words, so it keeps its icon. */
function iconOnly(children: React.ReactNode): boolean {
  const kids = React.Children.toArray(children);
  return (
    kids.length > 0 && kids.every(k => React.isValidElement(k) && (k.type === 'svg' || typeof k.type !== 'string'))
  );
}

/** One of the two stacked states of a loading-capable button. */
const LAYER = 'col-start-1 row-start-1 inline-flex items-center justify-center gap-[inherit]';

/**
 * The idle and busy content of a loading-capable control ("Shimmer", the owner's pick): on the press the label slides
 * up and out, the action's "…ing" words (`loadingLabel`, e.g. "Signing in…") slide in, and a soft light passes across
 * the button until it is done. Both states share one grid cell, so the button is as wide as the wider of the two and
 * never moves its neighbours. Shown on the press, and once shown it stays at least ~400ms (src/lib/loading.ts), so a
 * quick save reads as a calm confirmation, never a blink. With reduced motion the words just swap and nothing moves.
 * An icon-only button keeps its icon and gets the light alone (its aria-label and aria-busy say the rest).
 * Used by `Button` and by links drawn as buttons that leave the page (`PendingLink`: sign-in, the landing CTA).
 */
export function BusyLayers({
  busy,
  loadingLabel,
  children,
}: {
  busy: boolean;
  /** What is happening, as "…ing" words ("Saving…"); a plain "Working…" when not given. */
  loadingLabel?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations('busy');
  // instant on the press; the gate keeps it up for its minimum once shown
  const shown = useLoaderGate(busy, 0);
  if (iconOnly(children))
    return (
      <>
        <span data-slot="button-shine" aria-hidden="true" data-on={shown || undefined} />
        <span data-slot="button-face" className="inline-flex items-center justify-center gap-[inherit]">
          {children}
        </span>
      </>
    );
  return (
    <>
      <span data-slot="button-shine" aria-hidden="true" data-on={shown || undefined} />
      <span data-slot="button-face" className="inline-grid items-center justify-items-center gap-[inherit]">
        <span
          data-slot="button-idle"
          data-state={shown ? 'out' : undefined}
          aria-hidden={shown || undefined}
          inert={shown}
          className={cn(LAYER, shown && 'invisible')}
        >
          {children}
        </span>
        <span
          data-slot="button-busy"
          data-state={shown ? 'in' : undefined}
          aria-hidden={!shown || undefined}
          inert={!shown}
          className={cn(LAYER, !shown && 'invisible')}
        >
          {loadingLabel ?? t('working')}
        </span>
      </span>
    </>
  );
}
