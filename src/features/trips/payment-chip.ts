import type { Tone } from '@/components/data/status-badge';
import type { CardStatus } from '@/features/cards/model';
import type { Booking } from './model';

/** The viewer's own saved card as the lists know it; null = not known (an admin, cards off, or zinc unreachable). */
export type ViewerCard = CardStatus | 'None' | null;

/**
 * `card` is the neutral chip: "this is a card booking" and nothing about money. zinc's booking response carries no
 * charge, capture or refund state (only `status` and `paymentMethod`), so the lists never say "Paid" or "Refund pending".
 */
export type PaymentChipKind = 'waiting' | 'paused' | 'buying' | 'notCharged' | 'card';

export interface PaymentChip {
  kind: PaymentChipKind;
  tone: Tone;
  /** where "Paused" sends the customer to fix it */
  href?: string;
}

export function isCardBooking(b: Pick<Booking, 'paymentMethod'>): boolean {
  return b.paymentMethod?.toLowerCase() === 'card';
}

/** A card the robot cannot pick: declined, removed, or never saved. A card still being confirmed is not "paused". */
function cardBlocksBooking(card: ViewerCard): boolean {
  return card === 'Invalid' || card === 'Removed' || card === 'None';
}

/**
 * The payment chip on a booking (CARD-V1 section 1 / 6.5), derived ONLY from fields zinc really returns: the booking's
 * `status`, its `paymentMethod`, and the viewer's own card (GET Card). Only card bookings get one: a wallet booking has
 * nothing to say beyond its status.
 * - Pending: "Waiting" (nothing is charged until a seat is secured), or "Paused" when the viewer's card is unusable.
 * - Buying: "Seat found".
 * - Cancelled: zinc only cancels a Pending booking (and voids the authorisation), so "Not charged" is a safe claim.
 * - Anything else (Completed, Terminated, Refunded, Duplicate, ...): the neutral "Card booking" chip. zinc does not tell
 *   the customer whether the capture succeeded or a refund settled, so no "Paid" and no "Refund pending" here.
 */
export function paymentChip(b: Booking, card: ViewerCard): PaymentChip | null {
  if (!isCardBooking(b)) return null;
  switch (b.status) {
    case 'Pending':
      return cardBlocksBooking(card)
        ? { kind: 'paused', tone: 'warning', href: '/payment-methods' }
        : { kind: 'waiting', tone: 'info' };
    case 'Buying':
      return { kind: 'buying', tone: 'info' };
    case 'Cancelled':
      return { kind: 'notCharged', tone: 'neutral' };
    case 'Completed':
    case 'Terminated':
    case 'Refunded':
    case 'Duplicate':
      return { kind: 'card', tone: 'neutral' };
    default:
      return null;
  }
}
