import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import type { PiiBookingPurpose } from '@/lib/api/core/data-contracts';
import { callApi, type ApiResult } from '@/lib/api/problem';
import {
  toBookingAccess,
  toPayoutAccess,
  toRevealBundle,
  type BookingAccess,
  type PayoutAccess,
  type RevealBundle,
} from './model';

type RevealClient = Pick<
  Api<unknown>,
  'vUserPiiRevealCreate' | 'vWithdrawalPayoutDetailsCreate' | 'vBookingPiiAccessCreate'
>;

function unreadable(failure: string): ApiResult<never> {
  return {
    ok: false,
    problem: { kind: 'server', code: 'local', status: 0, title: 'Client Error', message: failure, traceId: 'local' },
  };
}

/** Data adapter for the reveals: the only place the dialogs reach the generated client. */
export function piiApi(client: RevealClient = browserApi()) {
  return {
    /** One fresh POST per reveal; nothing is cached anywhere. */
    async reveal(
      userId: string,
      body: { username: string; reason: string; note?: string },
      failure: string,
    ): Promise<ApiResult<RevealBundle>> {
      const r = await callApi(() => client.vUserPiiRevealCreate(userId, '1', body), failure);
      if (!r.ok) return r;
      const bundle = toRevealBundle(r.data);
      return bundle ? { ok: true, data: bundle } : unreadable(failure);
    },
    /** A booking's real values for one staff task, no username: audited, gated by the booking's status. */
    async bookingAccess(
      bookingId: string,
      purpose: PiiBookingPurpose,
      failure: string,
    ): Promise<ApiResult<BookingAccess>> {
      const r = await callApi(() => client.vBookingPiiAccessCreate(bookingId, '1', { purpose }), failure);
      if (!r.ok) return r;
      const access = toBookingAccess(r.data);
      return access ? { ok: true, data: access } : unreadable(failure);
    },
    /** The real PayNow number while a manual payout is due: audited. */
    async payoutNumber(withdrawalId: string, failure: string): Promise<ApiResult<PayoutAccess>> {
      const r = await callApi(() => client.vWithdrawalPayoutDetailsCreate(withdrawalId, '1'), failure);
      if (!r.ok) return r;
      const access = toPayoutAccess(r.data);
      return access ? { ok: true, data: access } : unreadable(failure);
    },
  };
}
