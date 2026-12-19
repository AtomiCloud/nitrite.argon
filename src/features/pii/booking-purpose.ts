import type { PiiBookingPurpose } from '@/lib/api/core/data-contracts';

/**
 * The staff task that may see ONE booking's real values without a typed username, by the booking's status (zinc
 * gates the same way and answers 409 pii_scope_not_applicable otherwise): complete a booking that needs manual
 * intervention, repair the ticket of a completed booking, handle the refund of a terminated/refunded one.
 */
export function purposeForStatus(status: string | null | undefined): PiiBookingPurpose | null {
  switch (status) {
    case 'RequireManualIntervention':
      return 'manual_intervention';
    case 'Completed':
      return 'ticket_repair';
    case 'Terminated':
    case 'Refunded':
      return 'terminate_refund';
    default:
      return null;
  }
}
