import 'server-only';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { toDaySchedule } from '@/features/schedules/mappers';
import type { DaySchedule } from '@/features/schedules/model';
import { toCostSummary, toPassengerSummary, toPriorityEligibility } from './mappers';
import type { CostSummary, PassengerSummary, PriorityEligibility } from './model';

export interface PurchaseSlot {
  date: string;
  time: string;
  direction: 'WToJ' | 'JToW';
}

/** What the purchase page loader needs from zinc; implemented by the adapter below, faked in tests. */
export interface PurchaseGateway {
  timetable(direction: 'WToJ' | 'JToW'): Promise<ApiResult<string[]>>;
  passengers(userId: string | undefined): Promise<ApiResult<PassengerSummary[]>>;
  quote(slot: PurchaseSlot): Promise<ApiResult<CostSummary>>;
  eligibility(slot: PurchaseSlot): Promise<ApiResult<PriorityEligibility>>;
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
    async passengers(userId) {
      const r = await callApi(() => api.vPassengerDetail('1', { UserId: userId }), m.passengers);
      return r.ok ? { ok: true, data: r.data.map(toPassengerSummary) } : r;
    },
    async quote(s) {
      const r = await callApi(() => api.vCostSummaryDetail('1', slotQuery(s)), m.cost);
      return r.ok ? { ok: true, data: toCostSummary(r.data) } : r;
    },
    async eligibility(s) {
      const r = await callApi(() => api.vBookingPriorityEligibilityDetail('1', slotQuery(s)), m.priority);
      return r.ok ? { ok: true, data: toPriorityEligibility(r.data) } : r;
    },
    scheduleOn: async date => {
      const r = await callApi(() => api.vScheduleRangeDetail(date, date, '1'), m.schedule);
      return r.ok ? { ok: true, data: r.data.map(toDaySchedule) } : r;
    },
  };
}

export function zincPurchaseGateway(accessToken: string, m: PurchaseMessages): PurchaseGateway {
  return zincPurchaseGatewayFor(zincApi(accessToken), m);
}
