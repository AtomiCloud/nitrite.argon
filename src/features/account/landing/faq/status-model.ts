import { BOOKING_STATUSES, TERMINATE_CUTOFF_MINUTES, type BookingStatus } from '@/features/trips/status';

/**
 * What the FAQ says about each booking status, in one place. The statuses are the real ones (`BOOKING_STATUSES`, the
 * chips are the app's own `StatusPill`), and the two actions follow the product:
 *   - Cancel: the booking page offers it only while the booking is Pending (booking-detail.tsx, CancelDialog).
 *   - Terminate: only for a Completed ticket, until TERMINATE_CUTOFF_MINUTES before departure (status.ts canTerminate).
 * Nothing here invents a status or a rule; the zinc sources behind each glossary line are quoted in the PR.
 */
export const canCancel = (s: BookingStatus): boolean => s === 'Pending';
export const canTerminateStatus = (s: BookingStatus): boolean => s === 'Completed';

/** Hours before departure after which a ticket can no longer be terminated. */
export const TERMINATE_HOURS = TERMINATE_CUTOFF_MINUTES / 60;

/** Every status, in the order the glossary explains them: the happy path, then how a booking ends, then the rare ones. */
export const GLOSSARY_STATUSES = [
  'Pending',
  'Buying',
  'Completed',
  'Cancelled',
  'Terminated',
  'Refunded',
  'Duplicate',
  'Recovering',
  'RequireManualIntervention',
] as const satisfies readonly BookingStatus[];

/**
 * The "what can I do" table: statuses that offer the same actions share a row. Buying, Recovering and Requires Manual
 * Intervention are being worked on by us; the rest are over.
 */
export const ACTION_GROUPS: readonly (readonly BookingStatus[])[] = [
  ['Pending'],
  ['Buying'],
  ['Completed'],
  ['Recovering', 'RequireManualIntervention'],
  ['Cancelled', 'Terminated', 'Refunded', 'Duplicate'],
];

export type ActionRow = { statuses: readonly BookingStatus[]; cancel: boolean; terminate: boolean };

export function actionRows(): ActionRow[] {
  return ACTION_GROUPS.map(statuses => ({
    statuses,
    cancel: statuses.some(canCancel),
    terminate: statuses.some(canTerminateStatus),
  }));
}

/** The money table: one row per status that has a money fact in the product or in zinc's customer emails. */
export const MONEY_ROWS: readonly {
  status: BookingStatus;
  tone: 'success' | 'warning' | 'info';
  /** a second short line: a released hold is one fact, money returned another, so they never share a sentence */
  second: boolean;
}[] = [
  { status: 'Pending', tone: 'success', second: false },
  { status: 'Buying', tone: 'info', second: false },
  { status: 'Completed', tone: 'success', second: true },
  { status: 'Cancelled', tone: 'success', second: true },
  { status: 'Terminated', tone: 'warning', second: true },
  { status: 'Refunded', tone: 'success', second: true },
  { status: 'Duplicate', tone: 'success', second: true },
  { status: 'RequireManualIntervention', tone: 'info', second: false },
];

export const isRealStatus = (s: string): s is BookingStatus => (BOOKING_STATUSES as readonly string[]).includes(s);

/** The glossary's "words" rows, in order. `priority` wears the app's own Priority badge. */
export const WORD_KEYS = [
  'priority',
  'standard',
  'timeslot',
  'preorder',
  'release',
  'secured',
  'cancel',
  'terminate',
] as const;
