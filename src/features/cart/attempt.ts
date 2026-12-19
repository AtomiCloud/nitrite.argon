import type { CartLine } from './model';

/**
 * A cart payment with no known outcome is kept (sessionStorage, via purchase/attempt.ts) so a reload cannot hand the
 * customer a fresh Pay button for bookings that may exist. This file only names the attempt: a digest of WHAT is
 * being paid (lines, passports, boost choices), so changing the cart is a different attempt. Nothing personal is
 * stored (the passport only goes into the digest).
 */
export function cartAttemptHash(userId: string, lines: CartLine[], method: string): string {
  const canonical = [
    'cart',
    userId,
    method,
    ...lines.map(l =>
      [l.date, l.time, l.direction, l.passenger.passportNumber.trim().toUpperCase(), l.priority].join('|'),
    ),
  ].join('\n');
  let h = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `cart-${h.toString(16).padStart(8, '0')}`;
}

/** What the customer confirmed, kept with the attempt so a re-send carries the SAME body (zinc 409s any other). */
export interface ConfirmedQuote {
  total: string;
  costs: string[];
}

export const encodeConfirmed = (c: ConfirmedQuote): string => JSON.stringify(c);

export function decodeConfirmed(raw: string | undefined): ConfirmedQuote | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ConfirmedQuote>;
    return typeof v.total === 'string' && Array.isArray(v.costs) && v.costs.every(c => typeof c === 'string')
      ? { total: v.total, costs: v.costs }
      : null;
  } catch {
    return null;
  }
}
