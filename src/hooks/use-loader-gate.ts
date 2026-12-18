'use client';
import { useEffect, useRef, useState } from 'react';
import { createLoaderGate, LOADER_DELAY_MS } from '@/lib/loading';

/**
 * Whether a loader should be on screen for `busy` (src/lib/loading.ts `createLoaderGate`): only once the wait has
 * lasted `delay` (~300ms: a fast operation never shows one), and then for at least ~400ms so it never flickers.
 * Busy at the first render shows at once (nothing to debounce). `delay: 0` = show on the press.
 */
export function useLoaderGate(busy: boolean, delay: number = LOADER_DELAY_MS): boolean {
  const [visible, setVisible] = useState(busy);
  const gate = useRef<ReturnType<typeof createLoaderGate> | null>(null);
  useEffect(() => {
    const g = createLoaderGate(setVisible, { delay, initial: busy });
    gate.current = g;
    return () => {
      g.dispose();
      gate.current = null;
    };
    // the gate is made once per delay; `busy` changes go through set() below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delay]);
  useEffect(() => {
    gate.current?.set(busy);
  }, [busy]);
  // on the press: no debounce, and no extra render either (the loader shows in the same paint as the busy state)
  return delay <= 0 ? busy : visible;
}
