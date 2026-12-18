'use client';
import { useLoaderGate } from './use-loader-gate';

/**
 * `flag`, debounced like every loader: true only once `flag` has been true for ~300ms (fast operations never flash a
 * loader), and then for at least ~400ms (src/lib/loading.ts).
 */
export function useDelayedFlag(flag: boolean): boolean {
  return useLoaderGate(flag);
}
