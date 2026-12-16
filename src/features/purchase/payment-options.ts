import type { PaymentFeatures } from '@/features/cards/model';

export type PayMethod = 'card' | 'wallet';

export interface PaymentOptions {
  card: boolean;
  wallet: boolean;
  /** what the checkout selects first; null when the customer has nothing to pay with */
  initial: PayMethod | null;
}

/**
 * Which ways to pay this checkout offers (CARD-V1 6.3). SnatcherSeal is card-only: with the wallet flags off the
 * card is the only option. zinc stays the authority (it refuses a method whose flag is off); this only keeps the
 * customer from being offered one it will refuse.
 *  - card: both card flags on, and the booking is for the signed-in user (a card belongs to its owner, so an admin
 *    cannot book for someone else with their own card);
 *  - wallet: the wallet-purchase flag, or an admin's assisted purchase (admin-only tool, kept) when the card is not
 *    an option for it.
 */
export function paymentOptions(input: {
  features: Pick<PaymentFeatures, 'card' | 'cardBookings' | 'walletPurchase'>;
  isAdmin: boolean;
  /** true when the purchase is for the signed-in user's own account */
  forSelf: boolean;
}): PaymentOptions {
  const { features, isAdmin, forSelf } = input;
  const card = features.card && features.cardBookings && forSelf;
  const wallet = features.walletPurchase || (isAdmin && !card);
  return { card, wallet, initial: card ? 'card' : wallet ? 'wallet' : null };
}

/**
 * The method the checkout should actually use: the customer's pick while the options still allow it, otherwise
 * the options' own first choice (null when nothing is allowed any more). Needed because the options come from the
 * server and change when the page refreshes (a flag switched off, a card removed) while the pick lives in the browser.
 */
export function effectiveMethod(picked: PayMethod | null, options: PaymentOptions): PayMethod | null {
  if (picked === 'card' && options.card) return 'card';
  if (picked === 'wallet' && options.wallet) return 'wallet';
  return options.initial;
}
