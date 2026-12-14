import 'server-only';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import type { DaySchedule } from '@/features/schedules/model';
import type { CostSummaryRes, PassengerPrincipalRes, PriorityEligibilityRes } from './model';

export interface PurchaseSlot {
  date: string;
  time: string;
  direction: 'WToJ' | 'JToW';
}

/** What the purchase page loader needs from zinc; implemented by the adapter below, faked in tests. */
export interface PurchaseGateway {
  timetable(direction: 'WToJ' | 'JToW'): Promise<ApiResult<string[]>>;
  passengers(userId: string | undefined): Promise<ApiResult<PassengerPrincipalRes[]>>;
  quote(slot: PurchaseSlot): Promise<ApiResult<CostSummaryRes>>;
  eligibility(slot: PurchaseSlot): Promise<ApiResult<PriorityEligibilityRes>>;
  scheduleOn(date: string): Promise<ApiResult<DaySchedule[]>>;
}

export interface PurchaseMessages {
  passengers: string;
  cost: string;
  priority: string;
  schedule: string;
}

export function zincPurchaseGatewayFor(api: Api<unknown>, m: PurchaseMessages): PurchaseGateway {
  const slotQuery = (s: PurchaseSlot) => ({ Date: s.date, Time: s.time, Direction: s.direction });
  return {
    async timetable(direction) {
      const r = await callApi(() => api.vTimingDetail(direction, '1'), 'timing');
      return r.ok ? { ok: true, data: r.data.principal?.timings ?? [] } : r;
    },
    passengers: userId => callApi(() => api.vPassengerDetail('1', { UserId: userId }), m.passengers),
    quote: s => callApi(() => api.vCostSummaryDetail('1', slotQuery(s)), m.cost),
    eligibility: s => callApi(() => api.vBookingPriorityEligibilityDetail('1', slotQuery(s)), m.priority),
    scheduleOn: date => callApi(() => api.vScheduleRangeDetail(date, date, '1'), m.schedule),
  };
}

export function zincPurchaseGateway(accessToken: string, m: PurchaseMessages): PurchaseGateway {
  return zincPurchaseGatewayFor(zincApi(accessToken), m);
}
