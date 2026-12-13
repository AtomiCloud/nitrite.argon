import type { Tone } from '@/components/data/status-badge';
import { departureInstant, parseZincDate } from '@/lib/time/singapore';

/** zinc booking statuses, in argon's filter order (`BOOKING_STATUS` keys). */
export const BOOKING_STATUSES = [
  'Pending',
  'Buying',
  'Completed',
  'Cancelled',
  'Refunded',
  'Terminated',
  'Recovering',
  'Duplicate',
  'RequireManualIntervention',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export function isBookingStatus(v: unknown): v is BookingStatus {
  return typeof v === 'string' && (BOOKING_STATUSES as readonly string[]).includes(v);
}

/**
 * Status → soft tone. argon used flat colours (amber Pending, blue Buying,
 * green Completed, red Cancelled/Terminated, sky Refunded, orange Recovering,
 * purple Duplicate, rose RMI); the tone keeps the same meaning on our tokens.
 */
const TONES: Record<BookingStatus, Tone> = {
  Pending: 'warning',
  Buying: 'info',
  Completed: 'success',
  Cancelled: 'danger',
  Refunded: 'info',
  Terminated: 'danger',
  Recovering: 'warning',
  Duplicate: 'neutral',
  RequireManualIntervention: 'danger',
};

export function statusTone(status: string | null | undefined): Tone {
  return isBookingStatus(status) ? TONES[status] : 'neutral';
}

/** Statuses that are still waiting in the purchase queue (argon `queued`). */
export const QUEUED_STATUSES: readonly string[] = ['Pending', 'Buying', 'Recovering'];

export function isQueued(status: string | null | undefined): boolean {
  return status != null && QUEUED_STATUSES.includes(status);
}

/** Closed bookings that never got a ticket (detail shows "<status> on <date>"). */
export const ENDED_STATUSES: readonly string[] = ['Cancelled', 'Refunded', 'Terminated', 'Duplicate'];

export function isEnded(status: string | null | undefined): boolean {
  return status != null && ENDED_STATUSES.includes(status);
}

/** A termination must be requested at least this long before departure. */
export const TERMINATE_CUTOFF_MINUTES = 120;

/**
 * argon `canTerminate`: departure is Singapore wall-clock; terminating is
 * allowed until 2h before it (inclusive).
 */
export function canTerminate(
  date: string | null | undefined,
  time: string | null | undefined,
  now = new Date(),
): boolean {
  if (!date || !time) return false;
  const cutoff = departureInstant(parseZincDate(date), time).getTime() - TERMINATE_CUTOFF_MINUTES * 60_000;
  return now.getTime() <= cutoff;
}

export const PROGRESS_STEPS = ['Pending', 'Buying', 'Completed'] as const;
export type ProgressStep = (typeof PROGRESS_STEPS)[number];
export type StepState = 'done' | 'current' | 'upcoming' | 'attention';

/**
 * The happy path as a stepper: Queued (Pending) → Buying → Completed.
 * Recovering and RequireManualIntervention sit on the Buying step but flag it
 * as needing attention; ended statuses have no stepper (null).
 */
export function progress(status: string | null | undefined): { step: ProgressStep; state: StepState }[] | null {
  if (status == null || isEnded(status)) return null;
  const at: Record<string, { index: number; attention: boolean }> = {
    Pending: { index: 0, attention: false },
    Buying: { index: 1, attention: false },
    Recovering: { index: 1, attention: true },
    RequireManualIntervention: { index: 1, attention: true },
    Completed: { index: 2, attention: false },
  };
  const here = at[status];
  if (here == null) return null;
  return PROGRESS_STEPS.map((step, i) => {
    if (status === 'Completed') return { step, state: 'done' as const };
    if (i < here.index) return { step, state: 'done' as const };
    if (i === here.index) return { step, state: here.attention ? ('attention' as const) : ('current' as const) };
    return { step, state: 'upcoming' as const };
  });
}
