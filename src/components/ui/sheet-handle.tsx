'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/** How far (px) or how fast (px/ms) a downward drag must go before it counts as "dismiss". */
export const DISMISS_DISTANCE = 96;
export const DISMISS_VELOCITY = 0.55;

/** Pure: should a drag that ended at `distance` px after `ms` close the sheet? */
export function shouldDismiss(distance: number, ms: number): boolean {
  if (distance <= 0) return false;
  if (distance >= DISMISS_DISTANCE) return true;
  return distance >= 40 && distance / Math.max(ms, 1) >= DISMISS_VELOCITY;
}

/**
 * Swipe-down-to-close for a bottom sheet. Put `style` on the sheet and `<SheetHandle {...handle} />` inside it:
 * dragging the handle moves the sheet with the finger; let go past the threshold and it slides out and calls
 * `onDismiss`, otherwise it springs back.
 */
export function useSheetDrag(onDismiss: () => void) {
  const [dy, setDy] = React.useState(0);
  const [settling, setSettling] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const start = React.useRef<{ y: number; t: number } | null>(null);

  const style: React.CSSProperties | undefined =
    dy > 0 || leaving
      ? {
          transform: leaving ? 'translateY(100%)' : `translateY(${dy}px)`,
          transition: settling || leaving ? 'transform 180ms ease-out' : 'none',
        }
      : undefined;

  const handle = {
    onPointerDown: (e: React.PointerEvent) => {
      start.current = { y: e.clientY, t: e.timeStamp };
      setSettling(false);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current) setDy(Math.max(0, e.clientY - start.current.y));
    },
    onPointerUp: (e: React.PointerEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      if (shouldDismiss(e.clientY - s.y, e.timeStamp - s.t)) {
        setLeaving(true);
        window.setTimeout(() => {
          onDismiss();
          setLeaving(false);
          setDy(0);
        }, 170);
      } else {
        setSettling(true);
        setDy(0);
      }
    },
    onPointerCancel: () => {
      start.current = null;
      setSettling(true);
      setDy(0);
    },
  };
  return { style, handle };
}

/**
 * The grabber of a bottom sheet (Atoms / Airbnb refs): a 36x5 pill in a 32px-tall drag zone across the top.
 * Phones only (`sm:hidden`); the close button stays the accessible way out, so the handle is decorative.
 */
export function SheetHandle({
  className,
  ...handle
}: ReturnType<typeof useSheetDrag>['handle'] & { className?: string }) {
  return (
    <div
      data-slot="sheet-handle"
      aria-hidden="true"
      className={cn('absolute inset-x-0 top-0 z-10 flex h-8 touch-none justify-center pt-2.5 sm:hidden', className)}
      {...handle}
    >
      <span className="bg-ink/25 h-[5px] w-9 rounded-full" />
    </div>
  );
}
