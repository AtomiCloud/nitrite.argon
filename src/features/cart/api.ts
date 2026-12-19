import { ContentType } from '@/lib/api/core/http-client';
import type { Api } from '@/lib/api/core/Api';
import { browserApi } from '@/lib/api/browser';
import { callApi, localProblem, type ApiResult } from '@/lib/api/problem';
import {
  toCartQuote,
  toQuoteBody,
  toSubmitBody,
  toSubmitResult,
  type WireLinesQuote,
  type WireSubmitResponse,
} from './mappers';
import type { CartLine, CartMethod, CartQuote, CartSubmitResult } from './model';

/** What the cart needs from zinc; implemented by cartApi, faked in tests. */
export interface CartPort {
  /** POST Booking/{userId}/quote-lines: the price of every line and the reasons a line cannot be booked */
  quote(userId: string, lines: CartLine[], failure: string, method?: CartMethod): Promise<ApiResult<CartQuote>>;
  /**
   * POST Booking/{userId}/submit-lines with the card: creates every booking or none. `costs` and `expectedTotal`
   * are the quote the customer confirmed; zinc refuses (422 price_changed) when it moved. `idempotencyKey` makes a
   * re-send return the first submission instead of booking twice.
   */
  submit(
    userId: string,
    lines: CartLine[],
    costs: string[],
    expectedTotal: string,
    idempotencyKey: string,
    failure: string,
  ): Promise<ApiResult<CartSubmitResult>>;
}

/** zinc's quote-lines / submit-lines are not in the generated client yet: the adapter calls them through `request`. */
type CartClient = Pick<Api<unknown>, 'request'>;

const path = (userId: string, leaf: string) => `/api/v1/Booking/${encodeURIComponent(userId)}/${leaf}`;

export function cartApi(client: CartClient = browserApi()): CartPort {
  return {
    async quote(userId, lines, failure, method) {
      const r = await callApi(
        () =>
          client.request<WireLinesQuote>({
            path: path(userId, 'quote-lines'),
            method: 'POST',
            body: toQuoteBody(lines, method),
            secure: true,
            type: ContentType.Json,
            format: 'json',
          }),
        failure,
      );
      return r.ok ? { ok: true, data: toCartQuote(r.data) } : r;
    },
    async submit(userId, lines, costs, expectedTotal, idempotencyKey, failure) {
      const r = await callApi(
        () =>
          client.request<WireSubmitResponse>({
            path: path(userId, 'submit-lines'),
            method: 'POST',
            body: toSubmitBody(lines, costs, expectedTotal),
            secure: true,
            type: ContentType.Json,
            format: 'json',
            headers: { 'Idempotency-Key': idempotencyKey },
          }),
        failure,
      );
      if (!r.ok) return r;
      // a 200 that is not a submission: the bookings may exist, so this is an UNKNOWN outcome (a local failure)
      const done = toSubmitResult(r.data);
      return done ? { ok: true, data: done } : { ok: false, problem: localProblem(failure) };
    },
  };
}
