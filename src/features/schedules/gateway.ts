import 'server-only';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import type { Direction } from './query';
import type { DaySchedule, QueueCount, SlotPrice } from './model';

/** What the schedules feature needs from the outside world; implemented by zinc, injectable in tests. */
export interface SchedulesGateway {
  daySchedule(date: string): Promise<ApiResult<DaySchedule>>;
  timetable(direction: Direction): Promise<ApiResult<string[]>>;
  queueCounts(date: string, direction: Direction): Promise<ApiResult<QueueCount[]>>;
  prices(date: string, direction: Direction, times: string[]): Promise<ApiResult<SlotPrice[]>>;
}

export interface GatewayMessages {
  schedule: string;
  timing: string;
  counts: string;
  cost: string;
}

function map<A, B>(r: ApiResult<A>, f: (a: A) => B): ApiResult<B> {
  return r.ok ? { ok: true, data: f(r.data) } : r;
}

/** Adapter: generated zinc client -> schedules-owned models. */
export function zincSchedulesGatewayFor(api: Api<unknown>, m: GatewayMessages): SchedulesGateway {
  return {
    async daySchedule(date) {
      const r = await callApi(() => api.vScheduleDetail(date, '1'), m.schedule);
      return map(r, s => ({
        date: s.date,
        confirmed: s.confirmed,
        jToWExcluded: s.jToWExcluded,
        wToJExcluded: s.wToJExcluded,
      }));
    },
    async timetable(direction) {
      const r = await callApi(() => api.vTimingDetail(direction, '1'), m.timing);
      return map(r, t => t.principal.timings ?? []);
    },
    async queueCounts(date, direction) {
      const r = await callApi(() => api.vBookingCountsDetail2(date, direction, '1'), m.counts);
      return map(r, rows =>
        rows.map(c => ({
          time: c.time,
          ticketsNeeded: c.ticketsNeeded,
          priority: c.priority,
          normal: c.normal,
        })),
      );
    },
    async prices(date, direction, times) {
      const r = await callApi(
        () => api.vCostSummaryBatchDetail('1', { Date: date, Direction: direction, Times: times.join(',') }),
        m.cost,
      );
      return map(r, rows => rows.map(p => ({ ...p })));
    },
  };
}

export function zincSchedulesGateway(accessToken: string, m: GatewayMessages): SchedulesGateway {
  return zincSchedulesGatewayFor(zincApi(accessToken), m);
}
