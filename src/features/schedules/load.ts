import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { Failure } from '@/lib/api/problem';
import { zincSchedulesGateway, type SchedulesGateway } from './gateway';
import type { SlotPrice } from './model';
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
  | { ok: false; problem: Failure };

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
  gateway?: SchedulesGateway,
): Promise<SchedulesData> {
  const t = await getTranslations('errors.load');
  const zinc =
    gateway ??
    zincSchedulesGateway(accessToken, {
      schedule: t('schedule'),
      timing: t('timing'),
      counts: t('counts'),
      cost: t('cost'),
    });

  const [schedule, timetable, counts] = await Promise.all([
    zinc.daySchedule(date),
    zinc.timetable(direction),
    zinc.queueCounts(date, direction),
  ]);
  if (!schedule.ok) return { ok: false, problem: schedule.problem };
  if (!timetable.ok) return { ok: false, problem: timetable.problem };
  if (!counts.ok) return { ok: false, problem: counts.problem };

  const { times, release } = planBookableTimes({
    date,
    direction,
    schedule: schedule.data,
    timetable: timetable.data,
    now,
  });

  // Exact per-slot prices. Never fall back to Cost/self: it cannot apply
  // lead-time/date/time policies or discounts, so it would mislead.
  let prices: SlotPrice[] | null = [];
  let slotPricingFailed = false;
  const priced = timesToPrice(times);
  if (priced.length > 0) {
    const r = await zinc.prices(date, direction, priced);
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
