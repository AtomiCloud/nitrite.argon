import type { PaymentFeatures } from '@/features/cards/model';
import type { CartMethod } from './model';

export interface CartMethods {
  card: boolean;
  paynow: boolean;
  /** what the payment step selects first; null when nothing can pay the cart */
  initial: CartMethod | null;
}

/** Whether the cart exists at all: zinc accepts several trips in one checkout (the card gates are part of that). */
export const cartVisible = (f: Pick<PaymentFeatures, 'multiTripSubmit'>): boolean => f.multiTripSubmit;

/**
 * The ways to pay the cart (the payment step's picker). Card needs zinc's card gates; PayNow (one QR for the whole
 * cart) stays hidden until zinc says `payNowBookings`. A method zinc refuses is never offered; zinc stays the authority.
 */
export function cartMethods(
  f: Pick<PaymentFeatures, 'card' | 'cardBookings' | 'multiTripSubmit' | 'payNowBookings'>,
): CartMethods {
  const card = f.multiTripSubmit && f.card && f.cardBookings;
  const paynow = f.multiTripSubmit && f.payNowBookings;
  return { card, paynow, initial: card ? 'card' : paynow ? 'paynow' : null };
}

/** The pick while it is still allowed, else the first allowed method (the flags change while the page is open). */
export function effectiveCartMethod(picked: CartMethod | null, m: CartMethods): CartMethod | null {
  if (picked === 'card' && m.card) return 'card';
  if (picked === 'paynow' && m.paynow) return 'paynow';
  return m.initial;
}
