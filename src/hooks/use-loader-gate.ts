'use client';
import { useEffect, useRef, useState } from 'react';
import { createLoaderGate, LOADER_DELAY_MS } from '@/lib/loading';

/**
 * Whether a loader should be on screen for `busy` (src/lib/loading.ts `createLoaderGate`): only once the wait has
 * lasted `delay` (~300ms: a fast operation never shows one), and then for at least ~400ms so it never flickers.
 * Busy at the first render shows at once (nothing to debounce). `delay: 0` = show on the press (in the same paint).
 *
 * `delay` is a property of the control (instant or debounced), fixed for its life: it is read once, at mount, so one
 * gate owns what is on screen and a re-render can never show or hide the loader behind its back.
 */
export function useLoaderGate(busy: boolean, delay: number = LOADER_DELAY_MS): boolean {
  const [fixedDelay] = useState(delay);
  const [visible, setVisible] = useState(busy);
  const gate = useRef<ReturnType<typeof createLoaderGate> | null>(null);
  useEffect(() => {
    const g = createLoaderGate(setVisible, { delay: fixedDelay, initial: busy });
    gate.current = g;
    return () => {
      g.dispose();
      gate.current = null;
    };
    // made once; `busy` changes go through set() below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    gate.current?.set(busy);
  }, [busy]);
  // an instant control shows in the same paint as its busy state; the gate (already told) then owns the minimum
  return visible || (busy && fixedDelay <= 0);
}
