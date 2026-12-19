import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { planBookableTimes, timesToPrice } from '@/features/schedules/policy';
import type { DaySchedule, SlotPrice } from '@/features/schedules/model';
import type { Direction } from '@/features/schedules/query';
import { buildChips, type TimeChip } from './times';

/** What the "other times" sheet reads from zinc; implemented by the browser adapter below, faked in tests. */
export interface SlotChipsPort {
  daySchedule(date: string): Promise<ApiResult<DaySchedule>>;
  timetable(direction: Direction): Promise<ApiResult<string[]>>;
  prices(date: string, direction: Direction, times: string[]): Promise<ApiResult<SlotPrice[]>>;
}

type Client = Pick<Api<unknown>, 'vScheduleDetail' | 'vTimingDetail' | 'vCostSummaryBatchDetail'>;

function map<A, B>(r: ApiResult<A>, f: (a: A) => B): ApiResult<B> {
  return r.ok ? { ok: true, data: f(r.data) } : r;
}

/** The same three reads the schedules page makes (schedule, timetable, batch prices), through the browser proxy. */
export function slotChipsApi(client: Client = browserApi(), failure = 'Could not load the times'): SlotChipsPort {
  return {
    async daySchedule(date) {
      const r = await callApi(() => client.vScheduleDetail(date, '1'), failure);
      return map(r, s => ({
        date: s.date,
        confirmed: s.confirmed,
        jToWExcluded: s.jToWExcluded,
        wToJExcluded: s.wToJExcluded,
      }));
    },
    async timetable(direction) {
      const r = await callApi(() => client.vTimingDetail(direction, '1'), failure);
      return map(r, t => t.principal.timings ?? []);
    },
    async prices(date, direction, times) {
      const r = await callApi(
        () => client.vCostSummaryBatchDetail('1', { Date: date, Direction: direction, Times: times.join(',') }),
        failure,
      );
      return map(r, rows => rows.map(p => ({ ...p })));
    },
  };
}

export type SlotChips = { chips: TimeChip[]; ownPrice: number | null };

/**
 * The times that can be added to a trip: timetable minus the day's exclusions, minus anything inside the 3h cutoff,
 * each with its exact price. Past-cutoff and not-running times are simply absent. Pre-orders (a date or time KTMB has
 * not released) stay pickable, as they are on the schedules page. A price that never came back shows as unknown (and
 * is not pickable), never guessed.
 */
export async function loadSlotChips(
  port: SlotChipsPort,
  q: { date: string; direction: Direction; time: string; ownPrice?: number | null },
  now: Date = new Date(),
): Promise<ApiResult<SlotChips>> {
  const [schedule, timetable] = await Promise.all([port.daySchedule(q.date), port.timetable(q.direction)]);
  if (!schedule.ok) return schedule;
  if (!timetable.ok) return timetable;
  const { times, release } = planBookableTimes({
    date: q.date,
    direction: q.direction,
    schedule: schedule.data,
    timetable: timetable.data,
    now,
  });
  const priced = timesToPrice(times);
  const prices = priced.length > 0 ? await port.prices(q.date, q.direction, priced) : { ok: true as const, data: [] };
  if (!prices.ok) return prices;
  return {
    ok: true,
    data: buildChips({
      ownTime: q.time,
      times,
      prices: prices.data,
      awaiting: release.awaitingTimes,
      ownPrice: q.ownPrice,
    }),
  };
}
