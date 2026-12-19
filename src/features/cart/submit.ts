import type { Failure } from '@/lib/api/problem';
import { isAmbiguous, isKeyConflict } from '@/features/purchase/submit';
import type { PayNowPort } from '@/features/paynow/api';
import type { PayNowOrder } from '@/features/paynow/model';
import type { CartPort } from './api';
import type { CartLine, CartMethod, CartSubmitResult } from './model';

export interface CartSubmitRequest {
  userId: string;
  method: CartMethod;
  lines: CartLine[];
  /** zinc's canonical cost of each line, in line order, as the customer confirmed them */
  costs: string[];
  /** zinc's canonical total the customer confirmed */
  total: string;
  idempotencyKey: string;
}

export type CartSubmitOutcome =
  | { kind: 'ok'; result: CartSubmitResult }
  /** PayNow: every booking exists, waiting for the one QR to be paid */
  | { kind: 'order'; order: PayNowOrder }
  /** the total moved since the customer confirmed: nothing was booked or charged; show the new quote */
  | { kind: 'price-changed' }
  /** a line cannot be booked (a train that no longer runs, the cut-off passed, ...): nothing was booked */
  | { kind: 'line-problems' }
  | { kind: 'card-required'; problem: Failure }
  /** PayNow: zinc does not know where to send refunds yet: the customer saves that first, then retries */
  | { kind: 'profile-required' }
  /** PayNow: Airwallex could not make the QR. Nothing was booked or charged; a retry needs a NEW key */
  | { kind: 'paynow-unavailable'; problem: Failure }
  /** zinc has the multi-trip flag off (or the method): the cart cannot be paid */
  | { kind: 'unavailable'; problem: Failure }
  /** no definite answer: the bookings may exist, so only a re-send with the SAME key may follow */
  | { kind: 'unconfirmed'; problem: Failure }
  /** the key was used for a different request: this attempt cannot be replayed, the customer must look */
  | { kind: 'key-conflict'; problem: Failure }
  | { kind: 'failed'; problem: Failure };

/**
 * No definite answer came back: the connection dropped (status 0), the proxy could not reach zinc, or the server
 * answered 5xx, whatever the body's type says (a 5xx with a Problem type argon does not know is still a 5xx).
 */
export function isUncertain(problem: Failure): boolean {
  return isAmbiguous(problem) || problem.status === 0 || problem.status >= 500;
}

/** Sort a submit-lines / paynow-orders failure into what the cart does next (zinc's stable `reason` codes). */
export function classifySubmit(problem: Failure): CartSubmitOutcome {
  if (isKeyConflict(problem)) return { kind: 'key-conflict', problem };
  if (problem.status === 422 && problem.reason === 'price_changed') return { kind: 'price-changed' };
  if (problem.status === 422 && problem.reason === 'line_problems') return { kind: 'line-problems' };
  if (problem.status === 422 && problem.reason === 'card_required') return { kind: 'card-required', problem };
  if (problem.status === 422 && problem.reason === 'paynow_profile_required') return { kind: 'profile-required' };
  // zinc says so explicitly: the QR was never made, nothing exists (a 5xx that would otherwise read as "not sure")
  if (problem.status === 502 && problem.reason === 'paynow_unavailable') return { kind: 'paynow-unavailable', problem };
  if (problem.status === 404) return { kind: 'unavailable', problem };
  return { kind: isUncertain(problem) ? 'unconfirmed' : 'failed', problem };
}

/**
 * Pay the whole cart in ONE call: with the saved card every booking is created, or none; with PayNow every booking
 * is created waiting for the one QR, or none.
 */
export async function submitCart(
  port: CartPort,
  payNow: PayNowPort,
  req: CartSubmitRequest,
  failure: string,
): Promise<CartSubmitOutcome> {
  if (req.method === 'paynow') {
    const o = await payNow.createOrder(req.userId, req.lines, req.costs, req.total, req.idempotencyKey, failure);
    return o.ok ? { kind: 'order', order: o.data } : classifySubmit(o.problem);
  }
  const r = await port.submit(req.userId, req.lines, req.costs, req.total, req.idempotencyKey, failure);
  return r.ok ? { kind: 'ok', result: r.data } : classifySubmit(r.problem);
}
