import type { Failure } from '@/lib/api/problem';
import { isAmbiguous, isKeyConflict } from '@/features/purchase/submit';
import type { CartPort } from './api';
import type { CartLine, CartSubmitResult } from './model';

export interface CartSubmitRequest {
  userId: string;
  lines: CartLine[];
  /** zinc's canonical cost of each line, in line order, as the customer confirmed them */
  costs: string[];
  /** zinc's canonical total the customer confirmed */
  total: string;
  idempotencyKey: string;
}

export type CartSubmitOutcome =
  | { kind: 'ok'; result: CartSubmitResult }
  /** the total moved since the customer confirmed: nothing was booked or charged; show the new quote */
  | { kind: 'price-changed' }
  /** a line cannot be booked (a train that no longer runs, the cut-off passed, ...): nothing was booked */
  | { kind: 'line-problems' }
  | { kind: 'card-required'; problem: Failure }
  /** zinc has the multi-trip flag off (or card bookings): the cart cannot be paid */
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

/** Sort a submit-lines failure into what the cart does next (zinc's stable `reason` codes, SubmitService.cs). */
export function classifySubmit(problem: Failure): CartSubmitOutcome {
  if (isKeyConflict(problem)) return { kind: 'key-conflict', problem };
  if (problem.status === 422 && problem.reason === 'price_changed') return { kind: 'price-changed' };
  if (problem.status === 422 && problem.reason === 'line_problems') return { kind: 'line-problems' };
  if (problem.status === 422 && problem.reason === 'card_required') return { kind: 'card-required', problem };
  if (problem.status === 404) return { kind: 'unavailable', problem };
  return { kind: isUncertain(problem) ? 'unconfirmed' : 'failed', problem };
}

/** Pay the whole cart with the saved card in ONE call: every booking is created, or none. */
export async function submitCart(port: CartPort, req: CartSubmitRequest, failure: string): Promise<CartSubmitOutcome> {
  const r = await port.submit(req.userId, req.lines, req.costs, req.total, req.idempotencyKey, failure);
  return r.ok ? { kind: 'ok', result: r.data } : classifySubmit(r.problem);
}
