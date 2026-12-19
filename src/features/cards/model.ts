/**
 * Feature-owned card and payment-feature models. Plain TypeScript: nothing outside the adapters
 * (gateway.ts, api.ts, mappers.ts) knows zinc's wire shapes. A contract change is absorbed by the mappers.
 */

/** What the site may show, from zinc's GET Payment/features. */
export interface PaymentFeatures {
  card: boolean;
  cardBookings: boolean;
  walletTopUp: boolean;
  walletWithdrawal: boolean;
  walletPurchase: boolean;
  /** several trips in ONE payment (the cart): zinc accepts quote-lines / submit-lines */
  multiTripSubmit: boolean;
  /** the most trips one payment may carry (0 while the cart is off) */
  maxLinesPerSubmit: number;
  /** PayNow orders: pay a booking (or a whole cart) with one QR */
  payNowBookings: boolean;
  /** several times for ONE trip: the customer lists up to maxSlotsPerLine times and we buy the first that frees up */
  multiSlot: boolean;
  /** "keep us on the same train" for passengers who share the same times (only ever on with multiSlot) */
  partyTogether: boolean;
  /** the most times one trip may list, its own included (0 while multi-time is off) */
  maxSlotsPerLine: number;
}

/** Everything off: the safe answer when zinc cannot say. */
export const NO_FEATURES: PaymentFeatures = {
  card: false,
  cardBookings: false,
  walletTopUp: false,
  walletWithdrawal: false,
  walletPurchase: false,
  multiTripSubmit: false,
  maxLinesPerSubmit: 0,
  payNowBookings: false,
  multiSlot: false,
  partyTogether: false,
  maxSlotsPerLine: 0,
};

export type CardStatus = 'Pending' | 'Active' | 'Invalid' | 'Removed' | 'Unknown';

export interface SavedCard {
  id: string;
  status: CardStatus;
  brand: string | null;
  last4: string | null;
  expMonth: number | null;
  expYear: number | null;
  /** Why the card went Invalid (zinc's words, English). */
  invalidReason: string | null;
  /** False once the one allowed "I have updated my card" was used on this card. */
  canReactivate: boolean;
}

/**
 * What the browser needs to open Airwallex's hosted page and save a card: zinc's amount-0 intent (no charge is made)
 * and its secret, the Airwallex customer, and the currency/country. zinc owns the setup reference; the browser never sees it.
 */
export interface CardSetup {
  setupId: string;
  customerId: string;
  intentId: string;
  clientSecret: string;
  currency: string;
  countryCode: string;
}

/** The wallet (nav link, balance, wallet pages) shows while any wallet feature is on. */
export function walletVisible(f: PaymentFeatures): boolean {
  return f.walletTopUp || f.walletWithdrawal || f.walletPurchase;
}

/** What the email's reactivation link shows before the customer confirms: the card, read-only. */
export interface ReactivationPreview {
  brand: string | null;
  last4: string | null;
  expMonth: number | null;
  expYear: number | null;
}
