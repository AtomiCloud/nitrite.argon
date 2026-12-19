/**
 * Feature-owned cart models: plain TypeScript. zinc's quote-lines / submit-lines wire shapes are read by mappers.ts
 * only, so a contract change is a one-file change.
 */
import type { PassengerDetails, SlotKey } from '@/features/purchase/model';

/** One trip in the cart: a departure, who travels (zinc's dd-MM-yyyy dates) and whether the boost is on. */
export interface CartLine extends SlotKey {
  /** local id, for keys and edits (never sent to zinc) */
  id: string;
  passenger: PassengerDetails;
  /** the customer asked for the boost on this trip */
  priority: boolean;
  /** the boost was on offer when the trip was added: only then does the cart show its switch */
  canBoost: boolean;
}

/** The stable reason codes zinc puts on a quote line (Domain/Booking/SubmitService.cs Evaluate). */
export const LINE_PROBLEMS = [
  'past_cutoff',
  'not_running',
  'duplicate_line',
  'already_booked',
  'card_expires_before_trip',
  'priority_unavailable',
  'priority_full',
  'price_changed',
] as const;
export type LineProblem = (typeof LINE_PROBLEMS)[number];

export interface QuotedLine {
  /** zero-based position in the request */
  index: number;
  /** the ticket price (base + policies - discounts) */
  ticket: number;
  /** the boost fee on this line, 0 when none */
  priorityFee: number;
  /** zinc's canonical decimal for ticket + fee: what the customer confirms (`expectedCost`) */
  cost: string;
  /** reason codes; an unknown code is kept as is */
  problems: string[];
}

export interface CartQuote {
  lines: QuotedLine[];
  /** zinc's canonical decimal total: what the customer confirms (`expectedTotal`) */
  total: string;
  totalAmount: number;
}

export interface CartSubmitResult {
  submissionId: string;
  bookingIds: string[];
  lineCount: number;
  total: string;
}

/** How a cart can be paid. Card is the saved card; PayNow is one QR for the whole cart (zinc PayNow orders). */
export type CartMethod = 'card' | 'paynow';
