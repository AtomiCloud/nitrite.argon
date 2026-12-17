/**
 * What cancelling does to a ticket, in one place: the FAQ's cancel + refund
 * answers say the same two things (cancelling is always possible; only a
 * ticket we have NOT secured yet is refunded in full), so the toggle and the
 * comparison table are both drawn from this model and cannot drift apart.
 * Source copy: landing.faq.bb.q4 and bb.q5 (the policy page has the long form).
 */
export type TicketState = 'unsecured' | 'secured';

export type CancelOutcome = {
  /** Tickets can be cancelled at any time, secured or not */
  canCancel: true;
  /** `full`: refunded in full. `none`: cancelled but not eligible for a refund. */
  refund: 'full' | 'none';
};

export const ticketStates: readonly TicketState[] = ['unsecured', 'secured'];

export function cancelOutcome(state: TicketState): CancelOutcome {
  return { canCancel: true, refund: state === 'unsecured' ? 'full' : 'none' };
}
