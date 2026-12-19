import { clearPending, markPending, readPending, type PendingAttempt } from '@/features/purchase/attempt';
import type { CartLine, CartMethod } from './model';
import { CART_EVENT, parseCart } from './store';

/**
 * A cart payment with no known outcome is kept (via purchase/attempt.ts) so a reload cannot hand the customer a fresh
 * Pay button for bookings that may exist. There is ONE slot per signed-in user, in localStorage like the cart itself,
 * so every tab of the browser sees it: while it holds an unresolved attempt, no other cart payment may start, so editing
 * the cart (here or in another tab) cannot create a second attempt.
 *
 * The slot keeps the whole request body that was sent (the lines as they were, the confirmed per-line costs and
 * total): a re-send must carry byte-for-byte the SAME body under the SAME Idempotency-Key (zinc hashes the full body
 * and answers 409 to any other), whatever the cart looks like by then. The cart is in localStorage with the same
 * passenger details, so this copy exposes nothing new; it is removed once the outcome is known.
 */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const cartAttemptSlot = (userId: string): string => `cart:${userId}`;
/** The storage key purchase/attempt.ts files the slot under (the `storage` event names it). */
export const unresolvedKey = (userId: string): string => `purchase-attempt:${cartAttemptSlot(userId)}`;

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function announce(): void {
  try {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(CART_EVENT));
  } catch {
    /* no window */
  }
}

/** What the customer confirmed, and what was therefore sent. */
export interface ConfirmedCart {
  /** how it is paid: picks the endpoint (submit-lines or paynow-orders); the body is the same */
  method: CartMethod;
  lines: CartLine[];
  /** zinc's canonical cost of each line, in line order */
  costs: string[];
  /** zinc's canonical total */
  total: string;
}

export const encodeConfirmed = (c: ConfirmedCart): string => JSON.stringify(c);

export function decodeConfirmed(raw: string | undefined): ConfirmedCart | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ConfirmedCart>;
    const lines = parseCart(JSON.stringify(v.lines ?? null));
    const costs = v.costs;
    return typeof v.total === 'string' &&
      Array.isArray(costs) &&
      costs.every(c => typeof c === 'string') &&
      Array.isArray(v.lines) &&
      lines.length === v.lines.length &&
      lines.length === costs.length &&
      lines.length > 0
      ? { method: v.method === 'paynow' ? 'paynow' : 'card', lines, costs, total: v.total }
      : null;
  } catch {
    return null;
  }
}

/** The raw stored text (for useSyncExternalStore). */
export function readUnresolvedRaw(userId: string, s: Store | null = browserStore()): string {
  try {
    return s?.getItem(unresolvedKey(userId)) ?? '';
  } catch {
    return '';
  }
}

/** The user's unresolved cart payment, if any (`confirmed` is null when the stored body is damaged). */
export function readUnresolved(
  userId: string,
  s: Store | null = browserStore(),
): { attempt: PendingAttempt; confirmed: ConfirmedCart | null } | null {
  const attempt = readPending(cartAttemptSlot(userId), s);
  return attempt == null ? null : { attempt, confirmed: decodeConfirmed(attempt.quote) };
}

/**
 * Record, BEFORE the request leaves, the attempt about to be sent. Null when the browser would not keep it: a payment
 * whose recovery cannot be guaranteed must not start.
 */
export function markUnresolved(
  userId: string,
  confirmed: ConfirmedCart,
  s: Store | null = browserStore(),
): PendingAttempt | null {
  const slot = cartAttemptSlot(userId);
  // the slot is claimed only while it is empty: a second view (or tab) cannot replace an unresolved attempt
  if (readPending(slot, s) != null) return null;
  const attempt = markPending(slot, s, Date.now(), encodeConfirmed(confirmed));
  const saved = readPending(slot, s);
  announce();
  return saved != null && saved.key === attempt.key ? attempt : null;
}

/** Remove the record; false when it is STILL there afterwards (storage that would not let go), so no one trusts a stale one silently. */
export function clearUnresolved(userId: string, s: Store | null = browserStore(), onlyKey?: string): boolean {
  // with a key: only release the attempt that is still ours (a delayed finish must not clear a newer attempt)
  if (onlyKey != null) {
    const stored = readPending(cartAttemptSlot(userId), s);
    if (stored != null && stored.key !== onlyKey) return true;
  }
  clearPending(cartAttemptSlot(userId), s);
  announce();
  try {
    // the raw key, not readPending (which reports an unreadable store as "nothing there")
    return s != null && s.getItem(unresolvedKey(userId)) == null;
  } catch {
    return false;
  }
}
