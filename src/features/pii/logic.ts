import type { Failure } from '@/lib/api/problem';
import type { PiiBookingPurpose } from '@/lib/api/core/data-contracts';
import { MAX_TTL_MS } from './model';

/**
 * Why staff reveal: a CODE from zinc's fixed list (never free text; zinc rejects anything else).
 */
export const REASON_CODES = [
  'support_request',
  'refund_or_payout',
  'ticket_issue',
  'fraud_review',
  'legal_request',
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

/**
 * Who may see masked values: staff looking at somebody else's data. The owner of the data (a customer, or staff
 * looking at their own account) always gets the real values from zinc, so nothing is masked or revealable there.
 * This only mirrors zinc's rule to decide what to label; zinc is what actually masks.
 */
export function isMaskedFor(actor: { isAdmin: boolean; userId: string }, subjectUserId?: string | null): boolean {
  // an unknown owner is masked too (zinc fails closed): staff are only unmasked on their own account
  return actor.isAdmin && subjectUserId !== actor.userId;
}

export type RevealField = 'username' | 'reason';
export type RevealFieldError = 'usernameRequired' | 'usernameLong' | 'reasonRequired';
/** zinc refuses a longer username outright */
export const USERNAME_MAX = 256;

/**
 * Live validation of the reveal form. The username is checked only for being empty: zinc compares it EXACTLY as
 * typed (no trimming, no case folding), so what is typed is what is sent.
 */
export function validateReveal(input: {
  username: string;
  reason: string;
}): Partial<Record<RevealField, RevealFieldError>> {
  const errors: Partial<Record<RevealField, RevealFieldError>> = {};
  if (input.username === '') errors.username = 'usernameRequired';
  else if (input.username.length > USERNAME_MAX) errors.username = 'usernameLong';
  if (!(REASON_CODES as readonly string[]).includes(input.reason)) errors.reason = 'reasonRequired';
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

/** An email in zinc's masked shape (j***@e***.com): staff-only views label it without knowing the owner. */
export function isMaskedEmail(value: string | null | undefined): boolean {
  return typeof value === 'string' && /\*{3}@/.test(value);
}

/**
 * The MONOTONIC clock (milliseconds since the page started; it never steps, whatever happens to the wall clock).
 * Every reveal deadline and countdown uses it, so a system clock set back can never keep a grant alive.
 */
export const monoNow = (): number => performance.now();

/** When a grant that was requested at `startedAt` (monotonic) must be masked again: its lifetime, capped at five minutes. */
export function deadlineFor(startedAt: number, ttlMs: number): number {
  return startedAt + Math.min(ttlMs, MAX_TTL_MS);
}

/** Still showing? Exactly at the deadline it is already over. */
export function isLive(until: number, now: number): boolean {
  return now < until;
}

/** "4:07" for a remaining time; never negative. `floor` never shows more time than is left (a wait), `ceil` never less. */
export function clock(ms: number, round: 'ceil' | 'floor' = 'ceil'): string {
  const total = Math.max(0, round === 'floor' ? Math.floor(ms / 1000) : Math.ceil(ms / 1000));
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
