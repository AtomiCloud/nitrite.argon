import type { PurchasePort } from './api';
import type { CostSummary } from './model';
import { canonicalAmount, priceQuote, samePriceQuote } from './quote';
import type { Failure } from '@/lib/api/problem';
import { toZincDateString, type PassengerInput } from './schema';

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
  /** how this booking is paid; the wallet is zinc's default, so only a card is named on the wire */
  paymentMethod?: 'card' | 'wallet';
  /** sent as the Idempotency-Key: zinc replays the first booking this key and body made instead of booking twice */
  idempotencyKey?: string;
  /**
   * Re-send an attempt whose answer was lost: no new quote, no passenger save, the stored key and quote. The quote
   * check is skipped on purpose: if the first call booked, the booking is right whatever the price is now, and zinc
   * answers the replay before it checks the price.
   */
  replay?: boolean;
  /** the boost fee the customer approved (0 = free), when `priority`; zinc refuses the boost at any other fee */
  priorityFee?: number;
}

export interface PurchaseMessages {
  purchaseError: string;
  createPassengerError: string;
  priorityError: string;
}

export type PurchaseOutcome =
  | { kind: 'quote-failed'; problem: Failure }
  | { kind: 'price-changed'; latest: CostSummary }
  | { kind: 'passenger-failed'; problem: Failure }
  | { kind: 'purchase-failed'; problem: Failure }
  /** the purchase call got no definite answer: the booking may exist, so the caller must NOT offer a blind retry */
  | { kind: 'purchase-unconfirmed'; problem: Failure }
  /** the key was used for a different request: this attempt cannot be replayed safely, the customer must look */
  | { kind: 'key-conflict'; problem: Failure }
  | { kind: 'ok'; bookingId: string; priority: 'none' | 'ok' | 'failed' | 'price-changed' };

/**
 * A failure is AMBIGUOUS (the booking may already exist) when no definite 4xx came back: the connection dropped or
 * timed out (a local failure, status 0), the proxy could not reach zinc, or zinc answered 5xx. A 4xx is zinc saying
 * nothing was created. Because the purchase carries an Idempotency-Key, an ambiguous attempt can be re-sent with the
 * same key: zinc then returns the booking the first call made, or makes it once.
 */
export function isAmbiguous(problem: Failure): boolean {
  return problem.kind === 'client' || problem.kind === 'unavailable' || problem.kind === 'server';
}

/**
 * zinc's 409 for an Idempotency-Key that was first used with a different body (or by submit-lines). Other 409s share
 * the problem type (`already_booked`: this passenger already has a booking on that train), so the stable code on the
 * body decides; those are definite failures, not a conflict.
 */
export function isKeyConflict(problem: Failure): boolean {
  return (
    problem.status === 409 && problem.code === 'booking_submission_problem' && problem.reason === 'idempotency_conflict'
  );
}

/**
 * argon PurchaseBooking.buy(), as a pure sequence over the purchase port:
 *  1. re-read the quote; if it moved since the customer confirmed, stop
 *     (never silently charge a different amount);
 *  2. optionally save the passenger (a failure aborts, as in argon);
 *  3. purchase with expectedCost = the confirmed quote (zinc re-checks it);
 *  4. if opted in, prioritize. A prioritize failure keeps the booking.
 */
export async function submitPurchase(
  port: PurchasePort,
  req: PurchaseRequest,
  m: PurchaseMessages,
): Promise<PurchaseOutcome> {
  const slot = { date: req.date, time: req.time, direction: req.direction };
  if (!req.replay) {
    const latest = await port.quote(slot, m.purchaseError);
    if (!latest.ok) return { kind: 'quote-failed', problem: latest.problem };
    if (!samePriceQuote(req.confirmedQuote, priceQuote(latest.data)))
      return { kind: 'price-changed', latest: latest.data };
  }

  const passenger = {
    fullName: req.passenger.fullName,
    gender: req.passenger.gender,
    passportNumber: req.passenger.passportNumber,
    passportExpiry: toZincDateString(req.passenger.passportExpiry),
  };

  if (req.savePassenger && !req.replay) {
    const saved = await port.savePassenger(req.userId, passenger, m.createPassengerError);
    if (!saved.ok) return { kind: 'passenger-failed', problem: saved.problem };
  }

  const booking = await port.purchase(
    req.userId,
    {
      ...slot,
      expectedCost: req.confirmedQuote,
      passenger,
      ...(req.paymentMethod === 'card' ? { paymentMethod: 'card' as const } : {}),
    },
    m.purchaseError,
    req.idempotencyKey,
  );
  if (!booking.ok) {
    if (isKeyConflict(booking.problem)) return { kind: 'key-conflict', problem: booking.problem };
    return {
      kind: isAmbiguous(booking.problem) ? 'purchase-unconfirmed' : 'purchase-failed',
      problem: booking.problem,
    };
  }

  const bookingId = booking.data.bookingId;
  if (!req.priority) return { kind: 'ok', bookingId, priority: 'none' };
  // the fee the customer approved goes with the call: if the fee changed since (a free boost turned paid), zinc
  // refuses it and nothing extra is charged
  const expectedFee = req.priorityFee === undefined ? undefined : canonicalAmount(req.priorityFee);
  const p = await port.prioritize(req.userId, bookingId, m.priorityError, expectedFee);
  if (p.ok) return { kind: 'ok', bookingId, priority: 'ok' };
  return { kind: 'ok', bookingId, priority: p.problem.code === 'booking_price_changed' ? 'price-changed' : 'failed' };
}

/**
 * argon's balance gate: the wallet must cover the price AND the priority fee,
 * so the follow-up prioritize call cannot fail on funds.
 */
export function canAfford(wallet: number, cost: number, priorityFee: number): boolean {
  return wallet >= cost + priorityFee;
}
