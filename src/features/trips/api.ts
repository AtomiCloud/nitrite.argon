import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import type {
  BookingKtmbCheckRes,
  BookingQueueRes,
  FeeRes,
  PriorityEligibilityRes,
} from '@/lib/api/core/data-contracts';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { slotQuery, type BookingFilters } from './list-query';
import type { BookingQueue, Fee, KtmbCheck, ManualCompletion, OwnerScope, PriorityEligibility } from './model';

type BookingClient = Pick<
  Api<unknown>,
  | 'vBookingRevertCreate'
  | 'vBookingCancelCreate'
  | 'vBookingTerminateCreate'
  | 'vBookingPrioritizeCreate'
  | 'vBookingCompleteCreate'
  | 'vBookingCompleteNoCollectCreate'
  | 'vAdminBookingTicketRepairCreate'
  | 'vBookingQueueDetail'
  | 'vBookingKtmbCheckDetail'
  | 'vBookingKtmbCheckCreate'
  | 'vBookingPriorityEligibilityDetail'
  | 'vBookingPriorityEligibilityDetail2'
  | 'vBookingSearchCountDetail'
  | 'vFeeDetail'
>;

type WireQueueSlots = { slots?: { time?: string; position?: number | null; total?: number | null }[] | null };

export function toBookingQueue(res: BookingQueueRes): BookingQueue {
  const slots = (res as BookingQueueRes & WireQueueSlots).slots;
  return {
    status: res.status,
    position: res.position,
    total: res.total,
    priorityTotal: res.priorityTotal,
    normalTotal: res.normalTotal,
    ...(Array.isArray(slots) && slots.length > 0
      ? {
          slots: slots
            .filter(s => typeof s.time === 'string')
            .map(s => ({ time: s.time as string, position: s.position ?? null, total: s.total ?? null })),
        }
      : {}),
  };
}

export function toKtmbCheck(res: BookingKtmbCheckRes): KtmbCheck {
  return {
    id: res.id,
    bookingId: res.bookingId,
    status: res.status,
    requestedAt: res.requestedAt,
    requestedBy: res.requestedBy,
    checkedAt: res.checkedAt,
    ktmbBookingNo: res.ktmbBookingNo,
    ktmbTicketNo: res.ktmbTicketNo,
    claimedByBookingId: res.claimedByBookingId,
    claimedBySelf: res.claimedBySelf,
    error: res.error,
  };
}

export function toFee(res: FeeRes): Fee {
  return { percentage: res.percentage, flatAmount: res.flatAmount, cap: res.cap };
}

export function toPriorityEligibility(res: PriorityEligibilityRes): PriorityEligibility {
  return { eligible: res.eligible, fee: res.fee, free: res.free, slotCap: res.slotCap, slotsLeft: res.slotsLeft };
}

/** Owned list filters → zinc's count query: the same filters, no paging or sort. */
export function toBookingCountQuery(f: BookingFilters) {
  return {
    UserId: f.userId,
    Date: f.date,
    Direction: f.direction,
    Status: f.status,
    Time: f.time,
    PassengerName: f.passengerName,
    PassportNumber: f.passportNumber,
    ...slotQuery(f),
  };
}

/** `{ok:true,data}` → `{ok:true,data:null}` for calls whose body the UI ignores. */
function discard<T>(r: ApiResult<T>): ApiResult<null> {
  return r.ok ? { ok: true, data: null } : r;
}

function mapped<A, B>(r: ApiResult<A>, f: (a: A) => B): ApiResult<B> {
  return r.ok ? { ok: true, data: f(r.data) } : r;
}

/**
 * Data adapter for booking actions and reads the browser makes: the only place the booking
 * components reach the generated client. Every `failure` is the translated fallback message.
 */
export function bookingApi(client: BookingClient = browserApi()) {
  return {
    async revert(id: string, failure: string): Promise<ApiResult<null>> {
      return discard(await callApi(() => client.vBookingRevertCreate(id, '1.0', { force: true }), failure));
    },
    /**
     * `acceptLoss`: staff end a pay-started several-times booking from manual intervention (money back, no claim that
     * KTMB issued nothing); zinc refuses it without the flag. Sent only then, so every other cancel is unchanged.
     */
    async cancel(id: string, scope: OwnerScope, failure: string, acceptLoss = false): Promise<ApiResult<null>> {
      const query = acceptLoss ? { ...scope, acceptLoss: true } : scope;
      return discard(await callApi(() => client.vBookingCancelCreate(id, '1.0', query), failure));
    },
    async terminate(id: string, scope: OwnerScope, failure: string): Promise<ApiResult<null>> {
      return discard(await callApi(() => client.vBookingTerminateCreate(id, '1.0', scope), failure));
    },
    /** `expectedFee`: the boost fee the customer approved (canonical, "0" for a free boost); zinc refuses any other */
    async prioritize(id: string, scope: OwnerScope, failure: string, expectedFee?: string): Promise<ApiResult<null>> {
      const query = expectedFee === undefined ? scope : { ...scope, expectedPriorityFee: expectedFee };
      return discard(await callApi(() => client.vBookingPrioritizeCreate(id, '1', query), failure));
    },
    /** Replace a Completed booking's ticket (admin; audited by zinc as ticket_repair). */
    async repairTicket(
      id: string,
      r: { file: File | null; bookingNo: string; ticketNo: string },
      failure: string,
    ): Promise<ApiResult<null>> {
      const body = {
        file: r.file ?? undefined,
        ...(r.bookingNo.trim() ? { bookingNo: r.bookingNo.trim() } : {}),
        ...(r.ticketNo.trim() ? { ticketNo: r.ticketNo.trim() } : {}),
      };
      return discard(await callApi(() => client.vAdminBookingTicketRepairCreate(id, '1', body), failure));
    },
    /** Complete by hand; `collect` also takes the held reserve, otherwise it stays held. */
    async complete(id: string, c: ManualCompletion, collect: boolean, failure: string): Promise<ApiResult<null>> {
      const body = { file: c.file };
      const query = { bookingNo: c.bookingNo, ticketNo: c.ticketNo };
      return discard(
        await callApi(
          () =>
            collect
              ? client.vBookingCompleteCreate(id, '1.0', body, query)
              : client.vBookingCompleteNoCollectCreate(id, '1.0', body, query),
          failure,
        ),
      );
    },
    async queue(id: string, scope: OwnerScope, failure: string): Promise<ApiResult<BookingQueue>> {
      return mapped(await callApi(() => client.vBookingQueueDetail(id, '1', scope), failure), toBookingQueue);
    },
    /** The latest KTMB check; a `notFound` failure means it was never checked. */
    async ktmbCheck(id: string, failure: string): Promise<ApiResult<KtmbCheck>> {
      return mapped(await callApi(() => client.vBookingKtmbCheckDetail(id, '1'), failure), toKtmbCheck);
    },
    async requestKtmbCheck(id: string, failure: string): Promise<ApiResult<KtmbCheck>> {
      return mapped(await callApi(() => client.vBookingKtmbCheckCreate(id, '1'), failure), toKtmbCheck);
    },
    /**
     * Booking-scoped first (zinc PR #42: hour policies judged against THIS timeslot, with slot counts);
     * degrades to the generic endpoint on an older zinc without the route.
     */
    async priorityEligibility(id: string, scope: OwnerScope, failure: string): Promise<ApiResult<PriorityEligibility>> {
      let r = await callApi(() => client.vBookingPriorityEligibilityDetail2(id, '1', scope), failure);
      if (!r.ok) r = await callApi(() => client.vBookingPriorityEligibilityDetail('1'), failure);
      return mapped(r, toPriorityEligibility);
    },
    async terminationFee(failure: string): Promise<ApiResult<Fee>> {
      return mapped(await callApi(() => client.vFeeDetail('Termination', '1.0'), failure), toFee);
    },
    /** How many bookings match the filters (paging and sort ignored). */
    async searchCount(f: BookingFilters, failure: string): Promise<ApiResult<number>> {
      return mapped(
        await callApi(() => client.vBookingSearchCountDetail('1', toBookingCountQuery(f)), failure),
        c => c.total,
      );
    },
  };
}
