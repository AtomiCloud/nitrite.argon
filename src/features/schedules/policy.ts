import type { CostSlotSummaryRes, SchedulePrincipalRes } from '@/lib/api/core/data-contracts';
import { detailSchedule, isAwaitingRelease, isDirectionAwaitingRelease } from '@/lib/release';
import { filterTimesAtOrAfterBookingCutoff } from '@/lib/time/singapore';
import type { Direction } from './query';
import { toSlotCount, type ReleaseInfo, type SlotCount } from './typing';

/**
 * Pure schedule policy: no I/O, no clock reads. `load.ts` fetches from zinc
 * and calls these with validated inputs and an explicit `now`.
 */

export interface Slot {
  time: string;
  count: SlotCount;
  /** Exact per-slot price for this user; null when batch pricing missed it. */
  price: CostSlotSummaryRes | null;
  /** KTMB has not released this time yet (pre-order: still bookable). */
  awaitingRelease: boolean;
}

type SlotCountRow = NonNullable<Parameters<typeof toSlotCount>[0]> & { time?: string | null };

/** Max times per batch pricing call (argon: slice(0, 100)). */
export const BATCH_LIMIT = 100;

export interface BookableTimes {
  /** Timetable minus the day's exclusions, minus anything inside the 3h booking cutoff. */
  times: string[];
  release: ReleaseInfo;
}

export function planBookableTimes(input: {
  date: string;
  direction: Direction;
  schedule: SchedulePrincipalRes;
  timetable: string[];
  now: Date;
}): BookableTimes {
  const { date, direction, schedule, timetable, now } = input;
  const excluded = (direction === 'JToW' ? schedule.jToWExcluded : schedule.wToJExcluded) ?? [];
  const times = filterTimesAtOrAfterBookingCutoff(
    date,
    timetable.filter(x => !excluded.includes(x)),
    now,
  );

  // The detail endpoint synthesizes an unconfirmed row for unreleased dates;
  // detailSchedule maps that back to "no row" (see src/lib/release.ts).
  const byDate = detailSchedule(schedule);
  const release: ReleaseInfo = {
    directionAwaiting: isDirectionAwaitingRelease(byDate, date, direction, timetable),
    awaitingTimes: times.filter(x => isAwaitingRelease(byDate, date, x, direction)),
  };
  return { times, release };
}

/** The times that go into the batch pricing call. */
export function timesToPrice(times: string[]): string[] {
  return times.slice(0, BATCH_LIMIT);
}

/** `slotPricingFailed` when any priced time is missing from the batch answer. */
export function pricingMissed(priced: string[], returned: CostSlotSummaryRes[]): boolean {
  const have = new Set(returned.map(x => x.time).filter((x): x is string => x != null));
  return priced.some(x => !have.has(x));
}

export function buildSlots(
  times: string[],
  counts: SlotCountRow[],
  prices: CostSlotSummaryRes[] | null,
  release: ReleaseInfo,
): Slot[] {
  const priceByTime = new Map((prices ?? []).map(p => [p.time ?? '', p]));
  return times.map(time => ({
    time,
    count: toSlotCount(counts.find(c => c.time === time)),
    price: priceByTime.get(time) ?? null,
    awaitingRelease: release.awaitingTimes.includes(time),
  }));
}
