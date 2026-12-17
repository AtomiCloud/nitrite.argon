import type { Failure } from '@/lib/api/problem';
import type { PiiBookingPurpose } from '@/lib/api/core/data-contracts';

/** The reason staff give for a reveal: 5..500 characters (zinc re-checks). */
export const REASON_MIN = 5;
export const REASON_MAX = 500;

/**
 * Who may see masked values: staff looking at somebody else's data. The owner of the data (a customer, or staff
 * looking at their own account) always gets the real values from zinc, so nothing is masked or revealable there.
 * This only mirrors zinc's rule to decide what to label; zinc is what actually masks.
 */
export function isMaskedFor(actor: { isAdmin: boolean; userId: string }, subjectUserId?: string | null): boolean {
  return actor.isAdmin && !!subjectUserId && subjectUserId !== actor.userId;
}

export type RevealField = 'username' | 'reason';
export type RevealFieldError = 'usernameRequired' | 'reasonShort' | 'reasonLong';

/** Live validation of the reveal form. Only the ends are trimmed (zinc compares the username exactly). */
export function validateReveal(input: {
  username: string;
  reason: string;
}): Partial<Record<RevealField, RevealFieldError>> {
  const errors: Partial<Record<RevealField, RevealFieldError>> = {};
  if (input.username.trim() === '') errors.username = 'usernameRequired';
  const reason = input.reason.trim().length;
  if (reason < REASON_MIN) errors.reason = 'reasonShort';
  else if (reason > REASON_MAX) errors.reason = 'reasonLong';
  return errors;
}

export type RevealFailureKind = 'mismatch' | 'rateLimited' | 'other';

/**
 * How a failed reveal reads. zinc names the two expected refusals by problem id (`reveal_username_mismatch`,
 * `reveal_rate_limited`; the same string rides in the body's `code`). A 429 is a rate limit whatever its type.
 * The screen never shows anything about the real username.
 */
export function revealFailureKind(f: Pick<Failure, 'code' | 'reason' | 'status'>): RevealFailureKind {
  if (f.code === 'reveal_rate_limited' || f.reason === 'reveal_rate_limited' || f.status === 429) return 'rateLimited';
  if (f.code === 'reveal_username_mismatch' || f.reason === 'reveal_username_mismatch') return 'mismatch';
  return 'other';
}

/** "4:07" for a remaining time; never negative. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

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

/** A masked PayNow number (zinc stars the middle); a real one never contains a star. */
export function isMaskedNumber(n: string | null | undefined): boolean {
  return !!n && n.includes('*');
}
