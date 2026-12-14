import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { CostSlotSummaryRes } from '@/lib/api/core/data-contracts';
import { callApi, type ProblemDetails } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import type { Direction } from './query';
import { buildSlots, planBookableTimes, pricingMissed, timesToPrice, type Slot } from './policy';
import type { ReleaseInfo } from './typing';

export type { Slot } from './policy';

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

/**
 * Port of argon src/routes/schedules/+page.ts. The effectful half: it reads
 * zinc and hands plain data to the pure policy in `policy.ts` (timetable minus
 * exclusions, the 3h booking cutoff, release state, slot building). Pre-orders
 * for dates or times KTMB has not released stay bookable; they are only labelled.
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

  const timetable = timing.data.principal.timings ?? [];
  const { times, release } = planBookableTimes({ date, direction, schedule: schedule.data, timetable, now });

  // Exact per-slot prices. Never fall back to Cost/self: it cannot apply
  // lead-time/date/time policies or discounts, so it would mislead.
  let prices: CostSlotSummaryRes[] | null = [];
  let slotPricingFailed = false;
  const priced = timesToPrice(times);
  if (priced.length > 0) {
    const r = await callApi(
      () => api.vCostSummaryBatchDetail('1', { Date: date, Direction: direction, Times: priced.join(',') }),
      t('cost'),
    );
    if (r.ok) {
      prices = r.data;
      slotPricingFailed = pricingMissed(priced, r.data);
    } else {
      console.error(r.problem);
      prices = null;
      slotPricingFailed = true;
    }
  }

  const slots = buildSlots(times, counts.data, prices, release);
  return { ok: true, date, direction, slots, slotPricingFailed, release, loadedAt: now.getTime() };
}
