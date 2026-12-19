import { clearPending, readPending, type PendingAttempt } from '@/features/purchase/attempt';
import type { CartLine } from './model';
import { parseCart } from './store';

/**
 * A cart payment with no known outcome is kept (sessionStorage, via purchase/attempt.ts) so a reload cannot hand the
 * customer a fresh Pay button for bookings that may exist. There is ONE slot per signed-in user: while it holds an
 * unresolved attempt, no other cart payment may start, so editing the cart cannot create a second attempt.
 *
 * The slot keeps the whole request body that was sent (the lines as they were, the confirmed per-line costs and
 * total): a re-send must carry byte-for-byte the SAME body under the SAME Idempotency-Key (zinc hashes the full body
 * and answers 409 to any other), whatever the cart looks like by then. The cart is in localStorage with the same
 * passenger details, so this copy exposes nothing new; it lives only as long as the tab and is removed once the
 * outcome is known.
 */
export const cartAttemptSlot = (userId: string): string => `cart:${userId}`;

/** What the customer confirmed, and what was therefore sent. */
export interface ConfirmedCart {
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
      ? { lines, costs, total: v.total }
      : null;
  } catch {
    return null;
  }
}

/** The user's unresolved cart payment, if any (`confirmed` is null when the stored body is damaged). */
export function readUnresolved(userId: string): { attempt: PendingAttempt; confirmed: ConfirmedCart | null } | null {
  const attempt = readPending(cartAttemptSlot(userId));
  return attempt == null ? null : { attempt, confirmed: decodeConfirmed(attempt.quote) };
}

export const clearUnresolved = (userId: string): void => clearPending(cartAttemptSlot(userId));
