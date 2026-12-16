import type { Tone } from '@/components/data/status-badge';
import type { CardStatus } from '@/features/cards/model';
import type { Booking } from './model';

/** The viewer's own saved card as the lists know it; null = not known (an admin, cards off, or zinc unreachable). */
export type ViewerCard = CardStatus | 'None' | null;

export type PaymentChipKind = 'waiting' | 'paused' | 'buying' | 'paid' | 'notCharged' | 'refundPending' | 'refundSent';

export interface PaymentChip {
  kind: PaymentChipKind;
  tone: Tone;
  /** where "Paused" sends the customer to fix it */
  href?: string;
  amount?: number;
  last4?: string;
}

export function isCardBooking(b: Pick<Booking, 'paymentMethod'>): boolean {
  return b.paymentMethod?.toLowerCase() === 'card';
}

/** A card the robot cannot pick: declined, removed, or never saved. A card still being confirmed is not "paused". */
function cardBlocksBooking(card: ViewerCard): boolean {
  return card === 'Invalid' || card === 'Removed' || card === 'None';
}

const SETTLED = new Set(['settled', 'succeeded', 'success', 'completed', 'refunded']);

/**
 * The payment chip on a booking (CARD-V1 section 1 / 6.5), derived from the booking, the viewer's card and the charge
 * zinc reports. Only card bookings get one: a wallet booking has nothing to say beyond its status. A queued card booking
 * is never "charged yet"; a ticket that was never bought is "Not charged".
 */
export function paymentChip(b: Booking, card: ViewerCard): PaymentChip | null {
  if (!isCardBooking(b)) return null;
  const pay = b.payment;
  const last4 = pay?.cardLast4 ?? undefined;
  switch (b.status) {
    case 'Pending':
      return cardBlocksBooking(card)
        ? { kind: 'paused', tone: 'warning', href: '/payment-methods' }
        : { kind: 'waiting', tone: 'info' };
    case 'Buying':
      return { kind: 'buying', tone: 'info' };
    case 'Completed': {
      // a refused capture is an admin matter (the ticket is still delivered): say nothing wrong rather than "Paid"
      if (pay?.chargeState != null && pay.chargeState !== 'Captured') return null;
      return { kind: 'paid', tone: 'success', amount: pay?.amount ?? undefined, last4 };
    }
    case 'Cancelled':
    case 'Refunded':
    case 'Duplicate':
      return { kind: 'notCharged', tone: 'neutral' };
    case 'Terminated': {
      const settled = pay?.refundStatus != null && SETTLED.has(pay.refundStatus.toLowerCase());
      return settled ? { kind: 'refundSent', tone: 'success', last4 } : { kind: 'refundPending', tone: 'warning' };
    }
    default:
      return null;
  }
}
