import type { Api } from '@/lib/api/core/Api';
import type { CostSummaryRes } from '@/lib/api/core/data-contracts';
import { priceQuote, samePriceQuote } from '@/lib/api/cost';
import { callApi, type ProblemDetails } from '@/lib/api/problem';
import { toZincDateString, type PassengerInput } from './schema';

export type PurchaseApi = Pick<
  Api<unknown>,
  'vCostSummaryDetail' | 'vPassengerCreate' | 'vBookingPurchaseCreate' | 'vBookingPrioritizeCreate'
>;

export interface PurchaseRequest {
  userId: string;
  date: string;
  time: string;
  direction: string;
  passenger: PassengerInput;
  /** the quote token the customer confirmed (frozen when the dialog opened) */
  confirmedQuote: string;
  savePassenger: boolean;
  priority: boolean;
}

export interface PurchaseMessages {
  purchaseError: string;
  createPassengerError: string;
  priorityError: string;
}

export type PurchaseOutcome =
  | { kind: 'quote-failed'; problem: ProblemDetails }
  | { kind: 'price-changed'; latest: CostSummaryRes }
  | { kind: 'passenger-failed'; problem: ProblemDetails }
  | { kind: 'purchase-failed'; problem: ProblemDetails }
  | { kind: 'ok'; bookingId: string; priority: 'none' | 'ok' | 'failed' };

/**
 * argon PurchaseBooking.buy(), as a pure sequence over the generated client:
 *  1. re-read the quote; if it moved since the customer confirmed, stop
 *     (never silently charge a different amount);
 *  2. optionally save the passenger (a failure aborts, as in argon);
 *  3. purchase with expectedCost = the confirmed quote (zinc re-checks it);
 *  4. if opted in, prioritize. A prioritize failure keeps the booking.
 */
export async function submitPurchase(
  api: PurchaseApi,
  req: PurchaseRequest,
  m: PurchaseMessages,
): Promise<PurchaseOutcome> {
  const latest = await callApi(
    () => api.vCostSummaryDetail('1', { Date: req.date, Time: req.time, Direction: req.direction }),
    m.purchaseError,
  );
  if (!latest.ok) return { kind: 'quote-failed', problem: latest.problem };
  if (!samePriceQuote(req.confirmedQuote, priceQuote(latest.data)))
    return { kind: 'price-changed', latest: latest.data };

  const passenger = {
    fullName: req.passenger.fullName,
    gender: req.passenger.gender,
    passportNumber: req.passenger.passportNumber,
    passportExpiry: toZincDateString(req.passenger.passportExpiry),
  };

  if (req.savePassenger) {
    const saved = await callApi(() => api.vPassengerCreate(req.userId, '1.0', passenger), m.createPassengerError);
    if (!saved.ok) return { kind: 'passenger-failed', problem: saved.problem };
  }

  const booking = await callApi(
    () =>
      api.vBookingPurchaseCreate(req.userId, '1', {
        date: req.date,
        time: req.time,
        direction: req.direction,
        expectedCost: req.confirmedQuote,
        passenger,
      }),
    m.purchaseError,
  );
  if (!booking.ok) return { kind: 'purchase-failed', problem: booking.problem };

  const bookingId = booking.data.id;
  if (!req.priority) return { kind: 'ok', bookingId, priority: 'none' };
  const p = await callApi(() => api.vBookingPrioritizeCreate(bookingId, '1', { userId: req.userId }), m.priorityError);
  return { kind: 'ok', bookingId, priority: p.ok ? 'ok' : 'failed' };
}

/**
 * argon's balance gate: the wallet must cover the price AND the priority fee,
 * so the follow-up prioritize call cannot fail on funds.
 */
export function canAfford(wallet: number, cost: number, priorityFee: number): boolean {
  return wallet >= cost + priorityFee;
}
