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
}

/** Everything off: the safe answer when zinc cannot say. */
export const NO_FEATURES: PaymentFeatures = {
  card: false,
  cardBookings: false,
  walletTopUp: false,
  walletWithdrawal: false,
  walletPurchase: false,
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

/** What the browser needs to save a card: the Airwallex customer, its secret, and our reference. */
export interface CardSetup {
  setupId: string;
  customerId: string;
  clientSecret: string;
  currency: string;
  /** The consent must carry metadata { setup_ref: setupRef } or zinc will not accept it. */
  setupRef: string;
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
