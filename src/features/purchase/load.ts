import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { CostSummaryRes, PassengerPrincipalRes, PriorityEligibilityRes } from '@/lib/api/core/data-contracts';
import { callApi, type ProblemDetails } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { indexSchedule, isAwaitingRelease } from '@/lib/release';
import { filterTimesAtOrAfterBookingCutoff } from '@/lib/time/singapore';
import { isDirection, parseQueryDate, type Direction } from '@/features/schedules/query';

export interface PurchaseQuery {
  date: string;
  time: string;
  direction: Direction;
  userId: string;
}

export type PurchaseData =
  | {
      ok: true;
      passengers: PassengerPrincipalRes[];
      cost: CostSummaryRes;
      eligibility: PriorityEligibilityRes;
      awaitingRelease: boolean;
    }
  | { ok: false; problem: ProblemDetails };

const TIME = /^\d{2}:\d{2}(:\d{2})?$/;

/**
 * Where /bookings/purchase must send the user back to /schedules instead of
 * offering a booking (argon +page.ts): bad/missing params (new), a departure
 * inside the 3h cutoff, or a time not in this direction's timetable. If the
 * timetable read fails we let zinc decide at purchase rather than block.
 */
export async function purchaseRedirect(
  raw: { date: string | null; time: string | null; direction: string | null },
  accessToken: string,
  now: Date = new Date(),
): Promise<string | null> {
  const back = (date: string | null, direction: string | null) => {
    const q = new URLSearchParams();
    if (date && parseQueryDate(date)) q.set('date', date);
    q.set('direction', isDirection(direction) ? direction : 'WToJ');
    return `/schedules?${q}`;
  };
  const { date, time, direction } = raw;
  if (!date || !parseQueryDate(date) || !time || !TIME.test(time) || !isDirection(direction)) {
    return back(date, direction);
  }
  if (!filterTimesAtOrAfterBookingCutoff(date, [time], now).includes(time)) return back(date, direction);

  const timetable = await callApi(() => zincApi(accessToken).vTimingDetail(direction, '1'), 'timing');
  const times = timetable.ok ? (timetable.data.principal?.timings ?? []) : [];
  if (times.length > 0 && !times.includes(time)) return back(date, direction);
  return null;
}

/** argon +page.ts load: passengers, the quote for THIS slot, priority eligibility, release state. */
export async function loadPurchase(
  accessToken: string,
  q: PurchaseQuery,
  opts: { isAdmin: boolean; ownUserId: string },
): Promise<PurchaseData> {
  const t = await getTranslations('errors.load');
  const api = zincApi(accessToken);
  const slot = { Date: q.date, Time: q.time, Direction: q.direction };

  const [passengers, cost, eligibility, schedule] = await Promise.all([
    // admins see every saved passenger (argon), users their own
    callApi(() => api.vPassengerDetail('1', { UserId: opts.isAdmin ? undefined : opts.ownUserId }), t('passengers')),
    // priced for THIS slot so the shown price is what zinc will charge
    callApi(() => api.vCostSummaryDetail('1', slot), t('cost')),
    // a bonus: on failure degrade to "not eligible", never block the purchase
    callApi(() => api.vBookingPriorityEligibilityDetail('1', slot), t('priority')),
    // pre-order notice only; quiet on failure
    callApi(() => api.vScheduleRangeDetail(q.date, q.date, '1'), t('schedule')),
  ]);
  if (!passengers.ok) return { ok: false, problem: passengers.problem };
  if (!cost.ok) return { ok: false, problem: cost.problem };
  if (!eligibility.ok) console.error(eligibility.problem);

  return {
    ok: true,
    passengers: passengers.data,
    cost: cost.data,
    eligibility: eligibility.ok ? eligibility.data : { eligible: false, fee: 0 },
    awaitingRelease: schedule.ok ? isAwaitingRelease(indexSchedule(schedule.data), q.date, q.time, q.direction) : false,
  };
}
