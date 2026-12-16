import type { Booking } from './model';

/**
 * Which fee notice the terminate dialog shows. A card refund is promised only for a booking whose money was really
 * taken (`paymentState` Captured): zinc refuses to terminate a card booking whose payment is not captured (Authorized,
 * CaptureFailed, or no summary), so promising "refunded to your card" there would end in an error and no money moving.
 */
export function feeNoticeKey(
  b: Pick<Booking, 'paymentMethod' | 'paymentState'>,
): 'feeNotice' | 'feeNoticeCard' | 'feeNoticeCardNeutral' {
  if (b.paymentMethod?.toLowerCase() !== 'card') return 'feeNotice';
  return b.paymentState?.toLowerCase() === 'captured' ? 'feeNoticeCard' : 'feeNoticeCardNeutral';
}
