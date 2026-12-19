'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { heldOrders } from '@/features/paynow/held';
import { CART_EVENT } from './store';

/** The PayNow orders this customer started here and has not seen end (the way back to a QR), live across tabs. */
export function useHeldOrders(userId: string): string[] {
  const raw = useSyncExternalStore(
    useMemo(
      () => (onChange: () => void) => {
        window.addEventListener(CART_EVENT, onChange);
        window.addEventListener('storage', onChange);
        return () => {
          window.removeEventListener(CART_EVENT, onChange);
          window.removeEventListener('storage', onChange);
        };
      },
      [],
    ),
    () => heldOrders(userId).sort().join(','),
    () => '',
  );
  return useMemo(() => (raw === '' ? [] : raw.split(',')), [raw]);
}
