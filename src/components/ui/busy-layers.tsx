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

/**
 * Whether a control's busy state is on screen: from the press, and once shown at least ~400ms (src/lib/loading.ts), so
 * a quick save reads as a calm beat, never a blink. The control stays busy (`aria-busy`, not pressable) for exactly
 * as long, so it never says "Saving…" while a second press could start another save.
 */
export function useBusyShown(busy: boolean): boolean {
  return useLoaderGate(busy, 0);
}

/**
 * A loading-capable <button> (what `Button` renders when given `loading`): busy (`aria-busy`, `data-loading`, and
 * disabled unless `busyDisables` is false) for as long as its busy words are up, not only while the work runs.
 */
export function BusyButton({
  busy,
  busyDisables,
  disabled,
  loadingLabel,
  children,
  ...props
}: React.ComponentProps<'button'> & { busy: boolean; busyDisables: boolean; loadingLabel?: React.ReactNode }) {
  const shown = useBusyShown(busy);
  return (
    <button
      data-loading={shown ? 'true' : undefined}
      aria-busy={shown ? true : undefined}
      disabled={disabled || (shown && busyDisables)}
      {...props}
    >
      <BusyLayers busy={busy} shown={shown} loadingLabel={loadingLabel}>
        {children}
      </BusyLayers>
    </button>
  );
}

/** One of the two stacked states of a loading-capable button. */
const LAYER = 'col-start-1 row-start-1 inline-flex items-center justify-center gap-[inherit]';

/**
 * The idle and busy content of a loading-capable control ("Shimmer", the owner's pick): on the press the label slides
 * up and out, the action's "…ing" words (`loadingLabel`, e.g. "Signing in…") slide in, and a soft light passes across
 * the button until it is done. Both states share one grid cell, so the button is as wide as the wider of the two and
 * never moves its neighbours. `shown` comes from `useBusyShown` in the control, which also keeps the control busy.
 * With reduced motion the words just swap and nothing moves. The words of the work being done stay up until they hide,
 * even if the caller's label moves on when the work ends (no "Requesting…" turning into "Loading…" in its last beat).
 * An icon-only button keeps its icon and gets the light alone (its aria-label and aria-busy say the rest).
 * Used by `Button` and by links drawn as buttons that leave the page (`PendingLink`: sign-in, the landing CTA).
 */
export function BusyLayers({
  busy,
  shown,
  loadingLabel,
  children,
}: {
  /** the work is running now */
  busy: boolean;
  /** the busy state is on screen (`useBusyShown`) */
  shown: boolean;
  /** What is happening, as "…ing" words ("Saving…"); a plain "Working…" when not given. */
  loadingLabel?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations('busy');
  // the words of the work that ran, kept for the rest of the minimum once it is done
  const [held, setHeld] = React.useState<React.ReactNode>(loadingLabel);
  const [heldKey, setHeldKey] = React.useState(labelKey(loadingLabel));
  if (busy && labelKey(loadingLabel) !== heldKey) {
    setHeld(loadingLabel);
    setHeldKey(labelKey(loadingLabel));
  }
  const words = (busy ? loadingLabel : held) ?? t('working');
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
          {words}
        </span>
      </span>
    </>
  );
}

/** A stable key for a label (labels are strings in practice; an element is keyed by its text-free identity). */
function labelKey(label: React.ReactNode): string {
  if (label == null || typeof label === 'boolean') return '';
  if (typeof label === 'string' || typeof label === 'number') return `s:${label}`;
  return 'node';
}
