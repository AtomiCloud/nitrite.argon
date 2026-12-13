import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { CostSlotSummaryRes } from '@/lib/api/core/data-contracts';
import { callApi, type ProblemDetails } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { detailSchedule, isAwaitingRelease, isDirectionAwaitingRelease } from '@/lib/release';
import { filterTimesAtOrAfterBookingCutoff } from '@/lib/time/singapore';
import type { Direction } from './query';
import { toSlotCount, type ReleaseInfo, type SlotCount } from './typing';

export interface Slot {
  time: string;
  count: SlotCount;
  /** Exact per-slot price for this user; null when batch pricing missed it. */
  price: CostSlotSummaryRes | null;
  /** KTMB has not released this time yet (pre-order: still bookable). */
  awaitingRelease: boolean;
}

export type SchedulesData =
  | {
      ok: true;
      date: string;
      direction: Direction;
      slots: Slot[];
      slotPricingFailed: boolean;
      release: ReleaseInfo | null;
      /** server clock when loaded (ms); lead-time buckets use it, refreshed every 30s */
      loadedAt: number;
    }
  | { ok: false; problem: ProblemDetails };

/** Max times per batch pricing call (argon: slice(0, 100)). */
const BATCH_LIMIT = 100;

/**
 * Port of argon src/routes/schedules/+page.ts. Lists today's bookable
 * departures for one date+direction: the direction's timetable minus the
 * day's exclusions, minus anything inside the 3h booking cutoff, each with
 * its queue count, exact price, and release state. Pre-orders for dates or
 * times KTMB has not released stay bookable; they are only labelled.
 */
export async function loadSchedules(
  accessToken: string,
  date: string,
  direction: Direction,
  now: Date = new Date(),
): Promise<SchedulesData> {
  const t = await getTranslations('errors.load');
  const api = zincApi(accessToken);

  const [schedule, timing, counts] = await Promise.all([
    callApi(() => api.vScheduleDetail(date, '1'), t('schedule')),
    callApi(() => api.vTimingDetail(direction, '1'), t('timing')),
    callApi(() => api.vBookingCountsDetail2(date, direction, '1'), t('counts')),
  ]);
  if (!schedule.ok) return { ok: false, problem: schedule.problem };
  if (!timing.ok) return { ok: false, problem: timing.problem };
  if (!counts.ok) return { ok: false, problem: counts.problem };

  const excluded = (direction === 'JToW' ? schedule.data.jToWExcluded : schedule.data.wToJExcluded) ?? [];
  const timetable = timing.data.principal.timings ?? [];
  const times = filterTimesAtOrAfterBookingCutoff(
    date,
    timetable.filter(x => !excluded.includes(x)),
    now,
  );

  // The detail endpoint synthesizes an unconfirmed row for unreleased dates;
  // detailSchedule maps that back to "no row" (see src/lib/release.ts).
  const byDate = detailSchedule(schedule.data);
  const release: ReleaseInfo = {
    directionAwaiting: isDirectionAwaitingRelease(byDate, date, direction, timetable),
    awaitingTimes: times.filter(x => isAwaitingRelease(byDate, date, x, direction)),
  };

  // Exact per-slot prices. Never fall back to Cost/self: it cannot apply
  // lead-time/date/time policies or discounts, so it would mislead.
  let prices: CostSlotSummaryRes[] | null = [];
  let slotPricingFailed = false;
  const priced = times.slice(0, BATCH_LIMIT);
  if (priced.length > 0) {
    const r = await callApi(
      () => api.vCostSummaryBatchDetail('1', { Date: date, Direction: direction, Times: priced.join(',') }),
      t('cost'),
    );
    if (r.ok) {
      prices = r.data;
      const returned = new Set(r.data.map(x => x.time).filter((x): x is string => x != null));
      slotPricingFailed = priced.some(x => !returned.has(x));
    } else {
      console.error(r.problem);
      prices = null;
      slotPricingFailed = true;
    }
  }

  const priceByTime = new Map((prices ?? []).map(p => [p.time ?? '', p]));
  const slots: Slot[] = times.map(time => ({
    time,
    count: toSlotCount(counts.data.find(c => c.time === time)),
    price: priceByTime.get(time) ?? null,
    awaitingRelease: release.awaitingTimes.includes(time),
  }));

  return { ok: true, date, direction, slots, slotPricingFailed, release, loadedAt: now.getTime() };
}
