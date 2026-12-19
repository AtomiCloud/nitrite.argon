import type { CartLine } from '@/features/cart/model';
import { parseCart, removePaid } from '@/features/cart/store';

/**
 * The trips a PayNow order was made for, kept (localStorage, per user and order) while the order waits to be paid: the
 * cart keeps them meanwhile, and the note is also the way back to the QR (the cart and the checkout offer "Resume
 * payment" for every held order, so leaving the QR page never strands an order). Only a PAID order removes the trips
 * (the exact ones sent) and only a successful removal forgets the note; an expired, cancelled or late order forgets the
 * note and leaves the trips in the cart to try again. Storage that will not keep this is harmless: the trips then
 * simply stay in the cart.
 */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & {
  length?: number;
  key?: (i: number) => string | null;
};

const PREFIX = 'paynow-order:';
const key = (userId: string, orderId: string) => `${PREFIX}${userId}:${orderId}`;

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Remember the order's trips. False when the browser would not keep them. */
export function holdLines(
  userId: string,
  orderId: string,
  lines: CartLine[],
  s: Store | null = browserStore(),
): boolean {
  try {
    if (s == null) return false;
    const text = JSON.stringify(lines);
    s.setItem(key(userId, orderId), text);
    return s.getItem(key(userId, orderId)) === text;
  } catch {
    return false;
  }
}

export function readHeld(userId: string, orderId: string, s: Store | null = browserStore()): CartLine[] {
  try {
    return parseCart(s?.getItem(key(userId, orderId)) ?? null);
  } catch {
    return [];
  }
}

/** The orders of this customer that were made here and not yet seen paid, expired or cancelled (the way back to a QR). */
export function heldOrders(userId: string, s: Store | null = browserStore()): string[] {
  const out: string[] = [];
  try {
    const prefix = `${PREFIX}${userId}:`;
    for (let i = 0; s?.key && i < (s.length ?? 0); i++) {
      const k = s.key(i);
      if (k?.startsWith(prefix)) out.push(k.slice(prefix.length));
    }
  } catch {
    /* nothing to offer */
  }
  return out;
}

function forget(userId: string, orderId: string, s: Store | null): void {
  try {
    s?.removeItem(key(userId, orderId));
  } catch {
    /* nothing to forget */
  }
}

/**
 * The order is PAID: take its trips out of the cart. The note stays until that worked, so a failed cleanup is retried
 * the next time the order is seen; returns whether the cart is now clean.
 */
export function settleHeld(userId: string, orderId: string, s: Store | null = browserStore()): boolean {
  const lines = readHeld(userId, orderId, s);
  if (lines.length > 0 && !removePaid(userId, lines, s)) return false;
  forget(userId, orderId, s);
  return true;
}

/** The order ended without a payment (expired, cancelled, paid late and refunded, under review): the trips stay in the cart. */
export function discardHeld(userId: string, orderId: string, s: Store | null = browserStore()): void {
  forget(userId, orderId, s);
}
