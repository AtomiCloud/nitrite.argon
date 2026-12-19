import type { CartLine } from '@/features/cart/model';
import { parseCart, removePaid } from '@/features/cart/store';

/**
 * The trips a PayNow order was made for, kept (localStorage, per user and order) until the order is paid: the cart
 * keeps them while the QR waits, and an expired or cancelled order leaves them there to try again. Only a PAID order
 * removes them (and only the exact trips that were sent). Storage that will not keep this is harmless: the trips then
 * simply stay in the cart.
 */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const key = (userId: string, orderId: string) => `paynow-order:${userId}:${orderId}`;

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function holdLines(userId: string, orderId: string, lines: CartLine[], s: Store | null = browserStore()): void {
  try {
    s?.setItem(key(userId, orderId), JSON.stringify(lines));
  } catch {
    /* the trips stay in the cart */
  }
}

export function readHeld(userId: string, orderId: string, s: Store | null = browserStore()): CartLine[] {
  try {
    return parseCart(s?.getItem(key(userId, orderId)) ?? null);
  } catch {
    return [];
  }
}

/** The order is paid: take its trips out of the cart and forget the note. */
export function settleHeld(userId: string, orderId: string, s: Store | null = browserStore()): void {
  const lines = readHeld(userId, orderId, s);
  if (lines.length > 0) removePaid(userId, lines, s);
  try {
    s?.removeItem(key(userId, orderId));
  } catch {
    /* nothing to forget */
  }
}
