'use client';
import { useSyncExternalStore } from 'react';

/** Tracks a CSS media query. Server render and first paint say `false` (the phone layout), then it follows the window. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    notify => {
      const m = window.matchMedia(query);
      m.addEventListener('change', notify);
      return () => m.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
