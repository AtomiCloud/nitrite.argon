import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import { callApi, localProblem, type ApiResult } from '@/lib/api/problem';
import { toCostSummary, toCreateBookingReq, toCreatePassengerReq } from './mappers';
import type { CostSummary, PassengerDetails, PurchaseOrder, SlotKey } from './model';

/** What the purchase use case needs from zinc; implemented by purchaseApi, faked in tests. */
export interface PurchasePort {
  quote(slot: SlotKey, failure: string): Promise<ApiResult<CostSummary>>;
  savePassenger(userId: string, passenger: PassengerDetails, failure: string): Promise<ApiResult<null>>;
  /** `idempotencyKey`: zinc replays the booking a first call with the same key and body created, instead of booking twice */
  purchase(
    userId: string,
    order: PurchaseOrder,
    failure: string,
    idempotencyKey?: string,
  ): Promise<ApiResult<{ bookingId: string }>>;
  /** `expectedFee`: the boost fee the customer approved (canonical, "0" for a free boost); zinc refuses any other fee */
  prioritize(userId: string, bookingId: string, failure: string, expectedFee?: string): Promise<ApiResult<null>>;
}

type PurchaseClient = Pick<
  Api<unknown>,
  'vCostSummaryDetail' | 'vPassengerCreate' | 'vBookingPurchaseCreate' | 'vBookingPrioritizeCreate'
>;

/** Browser adapter: the only place the checkout reaches the generated client. */
export function purchaseApi(client: PurchaseClient = browserApi()): PurchasePort {
  return {
    async quote(slot, failure) {
      const r = await callApi(
        () => client.vCostSummaryDetail('1', { Date: slot.date, Time: slot.time, Direction: slot.direction }),
        failure,
      );
      return r.ok ? { ok: true, data: toCostSummary(r.data) } : r;
    },
    async savePassenger(userId, passenger, failure) {
      const r = await callApi(() => client.vPassengerCreate(userId, '1.0', toCreatePassengerReq(passenger)), failure);
      return r.ok ? { ok: true, data: null } : r;
    },
    async purchase(userId, order, failure, idempotencyKey) {
      const r = await callApi(
        () =>
          client.vBookingPurchaseCreate(
            userId,
            '1',
            toCreateBookingReq(order),
            idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {},
          ),
        failure,
      );
      if (!r.ok) return r;
      // a 200 that is not a booking (invalid JSON, no id): the booking may exist, so this is an UNKNOWN outcome
      // (a local failure, which the caller treats as unconfirmed), not a crash and not a success
      const id: unknown = (r.data as { id?: unknown } | null | undefined)?.id;
      return typeof id === 'string' && id !== ''
        ? { ok: true, data: { bookingId: id } }
        : { ok: false, problem: localProblem(failure) };
    },
    async prioritize(userId, bookingId, failure, expectedFee) {
      const r = await callApi(
        () =>
          client.vBookingPrioritizeCreate(
            bookingId,
            '1',
            expectedFee === undefined ? { userId } : { userId, expectedPriorityFee: expectedFee },
          ),
        failure,
      );
      return r.ok ? { ok: true, data: null } : r;
    },
  };
}
