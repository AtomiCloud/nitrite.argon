import type { Tone } from '@/components/data/status-badge';
import type { CardStatus } from '@/features/cards/model';
import type { Booking } from './model';

/** The viewer's own saved card as the lists know it; null = not known (an admin, cards off, or zinc unreachable). */
export type ViewerCard = CardStatus | 'None' | null;

/**
 * `card` is the neutral chip: "this is a card booking" and nothing about money. It is what a booking shows when zinc
 * (an older one) sends no payment state. Money is only claimed from the fields zinc sends: `paymentState` (Captured =
 * paid) and `refundState`.
 */
export type PaymentChipKind =
  | 'waiting'
  | 'paused'
  | 'buying'
  | 'notCharged'
  | 'card'
  | 'held'
  | 'paid'
  | 'paymentIssue'
  | 'refundPending'
  | 'refundSent'
  | 'refundFailed';

export interface PaymentChip {
  kind: PaymentChipKind;
  tone: Tone;
  /** where "Paused" sends the customer to fix it */
  href?: string;
  /** SGD held, taken or refunded, when the label names it */
  amount?: number;
  /** the card that was charged, when zinc names it ("Visa 4242") */
  card?: { brand: string | null; last4: string };
}

export function isCardBooking(b: Pick<Booking, 'paymentMethod'>): boolean {
  return b.paymentMethod?.toLowerCase() === 'card';
}

/** A card the robot cannot pick: declined, removed, or never saved. A card still being confirmed is not "paused". */
function cardBlocksBooking(card: ViewerCard): boolean {
  return card === 'Invalid' || card === 'Removed' || card === 'None';
}

const num = (n: number | null | undefined): number | undefined =>
  typeof n === 'number' && Number.isFinite(n) ? n : undefined;

/** The card zinc says was charged; named only when zinc gave its last four. */
function chargedCard(b: Booking): PaymentChip['card'] {
  return b.cardLast4 ? { brand: b.cardBrand ?? null, last4: b.cardLast4 } : undefined;
}

/** The chip zinc's own payment fields call for, or null when they say nothing (an older zinc, or nothing held). */
function fromPayment(b: Booking): PaymentChip | null {
  const card = chargedCard(b);
  const refund = b.refundState?.toLowerCase();
  const amount = num(b.refundAmount);
  // a refund is the latest thing that happened to the money, so it leads
  if (refund === 'pending') return { kind: 'refundPending', tone: 'info', amount, card };
  if (refund === 'settled') return { kind: 'refundSent', tone: 'success', amount, card };
  if (refund === 'failed') return { kind: 'refundFailed', tone: 'warning', amount, card };
  switch (b.paymentState?.toLowerCase()) {
    case 'captured':
      return { kind: 'paid', tone: 'success', amount: num(b.paymentAmount), card };
    case 'capturefailed':
      return { kind: 'paymentIssue', tone: 'warning', amount: num(b.paymentAmount), card };
    case 'authorized':
      return { kind: 'held', tone: 'info', amount: num(b.paymentAmount), card };
    case 'voided':
      return { kind: 'notCharged', tone: 'neutral', card };
    default:
      return null;
  }
}

/**
 * The payment chip on a booking (CARD-V1 section 1 / 6.5), derived ONLY from fields zinc really returns: the booking's
 * `status`, its `paymentMethod`, zinc's payment summary (`paymentState`, `paymentAmount`, `cardBrand`/`cardLast4`,
 * `refundState`/`refundAmount`) and the viewer's own card (GET Card). Only card bookings get one: a wallet booking has
 * nothing to say beyond its status.
 * - Pending: "Waiting" (nothing is charged until a seat is secured), or "Paused" when the viewer's card is unusable.
 * - Buying: "Seat found".
 * - After that, zinc's payment summary decides: Paid (Captured), Held on your card (Authorized), a payment issue
 *   (CaptureFailed), Not charged (Voided), or a refund (Pending / Settled / Failed).
 * - No payment summary (an older zinc): Cancelled is "Not charged" (zinc only cancels a Pending booking and voids the
 *   hold); anything else is the neutral "Card booking" chip, never "Paid" or "Refund pending".
 */
export function paymentChip(b: Booking, card: ViewerCard): PaymentChip | null {
  if (!isCardBooking(b)) return null;
  // a queued or buying booking keeps its status chip (that is what the customer wants to know); from then on the
  // payment summary decides
  if (b.status !== 'Pending' && b.status !== 'Buying') {
    const paid = fromPayment(b);
    if (paid) return paid;
  }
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
