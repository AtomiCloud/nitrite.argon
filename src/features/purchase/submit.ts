import type { PurchasePort } from './api';
import type { CostSummary } from './model';
import { priceQuote, samePriceQuote } from './quote';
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
  | { kind: 'ok'; bookingId: string; priority: 'none' | 'ok' | 'failed' };

/**
 * zinc's purchase has no idempotency key, so a retry after a lost answer can book twice. A failure is AMBIGUOUS
 * (the booking may already exist) when no definite 4xx came back: the connection dropped or timed out (a local
 * failure, status 0), the proxy could not reach zinc, or zinc answered 5xx. A 4xx is zinc saying nothing was created.
 */
export function isAmbiguous(problem: Failure): boolean {
  return problem.kind === 'client' || problem.kind === 'unavailable' || problem.kind === 'server';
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
  const latest = await port.quote(slot, m.purchaseError);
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
  );
  if (!booking.ok)
    return {
      kind: isAmbiguous(booking.problem) ? 'purchase-unconfirmed' : 'purchase-failed',
      problem: booking.problem,
    };

  const bookingId = booking.data.bookingId;
  if (!req.priority) return { kind: 'ok', bookingId, priority: 'none' };
  const p = await port.prioritize(req.userId, bookingId, m.priorityError);
  return { kind: 'ok', bookingId, priority: p.ok ? 'ok' : 'failed' };
}

/**
 * argon's balance gate: the wallet must cover the price AND the priority fee,
 * so the follow-up prioritize call cannot fail on funds.
 */
export function canAfford(wallet: number, cost: number, priorityFee: number): boolean {
  return wallet >= cost + priorityFee;
}
