'use client';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { CartLine } from './model';
import { CART_EVENT, cartKey, parseCart, readCartRaw, writeCart } from './store';

function subscribe(userId: string) {
  return (onChange: () => void) => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === cartKey(userId)) onChange();
    };
    window.addEventListener(CART_EVENT, onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CART_EVENT, onChange);
      window.removeEventListener('storage', onStorage);
    };
  };
}

/** The signed-in user's cart, live across tabs. `ready` is false on the server render (nothing is known yet). */
export function useCart(userId: string) {
  const raw = useSyncExternalStore(
    useMemo(() => subscribe(userId), [userId]),
    () => readCartRaw(userId),
    () => null,
  );
  const lines: CartLine[] = useMemo(() => (raw ? parseCart(raw) : []), [raw]);
  const set = useCallback((next: CartLine[]) => writeCart(userId, next), [userId]);
  return { lines, ready: raw != null, set };
}
