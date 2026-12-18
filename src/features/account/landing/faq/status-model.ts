import { BOOKING_STATUSES, TERMINATE_CUTOFF_MINUTES, type BookingStatus } from '@/features/trips/status';

/**
 * What the FAQ says about each booking status, in one place. The statuses are the real ones (`BOOKING_STATUSES`, the
 * chips are the app's own `StatusPill`), and the two actions follow the product:
 *   - Cancel: the booking page offers it only while the booking is Pending (booking-detail.tsx, CancelDialog).
 *   - Terminate: only for a Completed ticket, until TERMINATE_CUTOFF_MINUTES before departure (status.ts canTerminate).
 * Nothing here invents a status or a rule; the zinc sources behind each status line are quoted in PR 58.
 */
export const canCancel = (s: BookingStatus): boolean => s === 'Pending';
export const canTerminateStatus = (s: BookingStatus): boolean => s === 'Completed';

/** Hours before departure after which a ticket can no longer be terminated. */
export const TERMINATE_HOURS = TERMINATE_CUTOFF_MINUTES / 60;

/**
 * "What does my status mean", told as a path: the usual one (Pending, Buying, Completed), the ways a booking ends,
 * then the two rare states where a check is needed.
 */
export const STATUS_PATH = {
  usual: ['Pending', 'Buying', 'Completed'],
  ended: ['Cancelled', 'Terminated', 'Refunded', 'Duplicate'],
  rare: ['Recovering', 'RequireManualIntervention'],
} as const satisfies Record<string, readonly BookingStatus[]>;

/** Every status, in the order the status answer explains them. */
export const GLOSSARY_STATUSES: readonly BookingStatus[] = [
  ...STATUS_PATH.usual,
  ...STATUS_PATH.ended,
  ...STATUS_PATH.rare,
];

/**
 * "What can I do", by status: statuses that offer the same actions share a row. Buying, Recovering and Requires
 * Manual Intervention are being worked on by us; the rest are over.
 */
export const ACTION_GROUPS = [
  { kind: 'cancel', statuses: ['Pending'] },
  { kind: 'terminate', statuses: ['Completed'] },
  { kind: 'working', statuses: ['Buying', 'Recovering', 'RequireManualIntervention'] },
  { kind: 'ended', statuses: ['Cancelled', 'Terminated', 'Refunded', 'Duplicate'] },
] as const satisfies readonly { kind: string; statuses: readonly BookingStatus[] }[];

export type ActionRow = { statuses: readonly BookingStatus[]; cancel: boolean; terminate: boolean };

export function actionRows(): ActionRow[] {
  return ACTION_GROUPS.map(({ statuses }) => ({
    statuses,
    cancel: statuses.some(canCancel),
    terminate: statuses.some(canTerminateStatus),
  }));
}

type MoneyRow = {
  /** key under landing.faq.bb.q5.rows */
  row: string;
  statuses: readonly BookingStatus[];
  /** a second short line: a released hold is one fact, money returned another, so they never share a sentence */
  second: boolean;
};

/**
 * "What happens to your money", grouped by the moment the booking is in. Cancelled, Refunded and Duplicate share one
 * row: all three end without a ticket, nothing is charged and any hold is released. Recovering has no money fact.
 */
export const MONEY_PHASES: readonly { phase: 'before' | 'after' | 'ended' | 'check'; rows: readonly MoneyRow[] }[] = [
  {
    phase: 'before',
    rows: [
      { row: 'Pending', statuses: ['Pending'], second: false },
      { row: 'Buying', statuses: ['Buying'], second: false },
    ],
  },
  {
    phase: 'after',
    rows: [
      { row: 'Completed', statuses: ['Completed'], second: true },
      { row: 'Terminated', statuses: ['Terminated'], second: true },
    ],
  },
  {
    phase: 'ended',
    rows: [{ row: 'ended', statuses: ['Cancelled', 'Refunded', 'Duplicate'], second: false }],
  },
  {
    phase: 'check',
    rows: [{ row: 'RequireManualIntervention', statuses: ['RequireManualIntervention'], second: false }],
  },
];

export const isRealStatus = (s: string): s is BookingStatus => (BOOKING_STATUSES as readonly string[]).includes(s);

/** The "words" answer, in order. `priority` wears the app's own Priority badge. */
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
