import { ContentType } from '@/lib/api/core/http-client';
import type { Api } from '@/lib/api/core/Api';
import { browserApi } from '@/lib/api/browser';
import { callApi, localProblem, type ApiResult } from '@/lib/api/problem';
import { toSubmitBody } from '@/features/cart/mappers';
import type { CartLine } from '@/features/cart/model';
import { toOrder, toProfile, type WireOrder, type WireProfile } from './mappers';
import type { PayNowOrder, PayNowProfile } from './model';

/** What PayNow needs from zinc; implemented by payNowApi, faked in tests. */
export interface PayNowPort {
  /** GET User/{id}/paynow: null when the customer has not saved where refunds go */
  getProfile(userId: string, failure: string): Promise<ApiResult<PayNowProfile | null>>;
  /** PUT User/{id}/paynow: zinc normalises; what it returns is what is stored */
  saveProfile(userId: string, profile: PayNowProfile, failure: string): Promise<ApiResult<PayNowProfile>>;
  /**
   * POST Booking/{userId}/paynow-orders: creates every booking (waiting for payment) and the one QR, or nothing.
   * Same body as submit-lines; `idempotencyKey` makes a re-send return the first order.
   */
  createOrder(
    userId: string,
    lines: CartLine[],
    costs: string[],
    expectedTotal: string,
    idempotencyKey: string,
    failure: string,
  ): Promise<ApiResult<PayNowOrder>>;
  /** GET Booking/{userId}/paynow-orders/{orderId} (a poll also lets zinc expire an overdue order) */
  getOrder(userId: string, orderId: string, failure: string): Promise<ApiResult<PayNowOrder>>;
  /** POST .../cancel: the customer leaves the QR. The answer may be Paid when the payment won the race. */
  cancelOrder(userId: string, orderId: string, failure: string): Promise<ApiResult<PayNowOrder>>;
}

type Client = Pick<Api<unknown>, 'request'>;

const booking = (userId: string, leaf: string) => `/api/v1/Booking/${encodeURIComponent(userId)}/${leaf}`;
const profilePath = (userId: string) => `/api/v1/User/${encodeURIComponent(userId)}/paynow`;

export function payNowApi(client: Client = browserApi()): PayNowPort {
  const order = async (call: () => ReturnType<Client['request']>, failure: string): Promise<ApiResult<PayNowOrder>> => {
    const r = await callApi(call as () => ReturnType<Client['request']>, failure);
    if (!r.ok) return r;
    // a 200 that is not an order: the order may exist, so this is an UNKNOWN outcome (a local failure)
    const o = toOrder(r.data as WireOrder);
    return o ? { ok: true, data: o } : { ok: false, problem: localProblem(failure) };
  };
  return {
    async getProfile(userId, failure) {
      const r = await callApi(
        () => client.request<WireProfile>({ path: profilePath(userId), method: 'GET', secure: true, format: 'json' }),
        failure,
      );
      if (r.ok) return { ok: true, data: toProfile(r.data) };
      return r.problem.status === 404 ? { ok: true, data: null } : r;
    },
    async saveProfile(userId, profile, failure) {
      const r = await callApi(
        () =>
          client.request<WireProfile>({
            path: profilePath(userId),
            method: 'PUT',
            body: { legalName: profile.legalName, phone: profile.phone },
            secure: true,
            type: ContentType.Json,
            format: 'json',
          }),
        failure,
      );
      if (!r.ok) return r;
      const saved = toProfile(r.data);
      return saved ? { ok: true, data: saved } : { ok: false, problem: localProblem(failure) };
    },
    createOrder(userId, lines, costs, expectedTotal, idempotencyKey, failure) {
      return order(
        () =>
          client.request<WireOrder>({
            path: booking(userId, 'paynow-orders'),
            method: 'POST',
            body: toSubmitBody(lines, costs, expectedTotal),
            secure: true,
            type: ContentType.Json,
            format: 'json',
            headers: { 'Idempotency-Key': idempotencyKey },
          }),
        failure,
      );
    },
    getOrder(userId, orderId, failure) {
      return order(
        () =>
          client.request<WireOrder>({
            path: booking(userId, `paynow-orders/${encodeURIComponent(orderId)}`),
            method: 'GET',
            secure: true,
            format: 'json',
          }),
        failure,
      );
    },
    cancelOrder(userId, orderId, failure) {
      return order(
        () =>
          client.request<WireOrder>({
            path: booking(userId, `paynow-orders/${encodeURIComponent(orderId)}/cancel`),
            method: 'POST',
            secure: true,
            format: 'json',
          }),
        failure,
      );
    },
  };
}
