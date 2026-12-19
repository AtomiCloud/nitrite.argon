import 'server-only';
import { getTranslations } from 'next-intl/server';
import { zincPurchaseGateway, type PurchaseGateway } from './gateway';
import type { CostSummary, PassengerSummary, PriorityEligibility } from './model';
import type { Failure } from '@/lib/api/problem';
import { indexSchedule, isAwaitingRelease } from '@/lib/release';
import { filterTimesAtOrAfterBookingCutoff } from '@/lib/time/singapore';
import { isDirection, parseQueryDate, type Direction } from '@/features/schedules/query';

/** When this page was rendered: a new value on every server render, so the client can tell a refresh from a re-render. */
export function renderStamp(): number {
  return Date.now();
}

export interface PurchaseQuery {
  date: string;
  time: string;
  direction: Direction;
  userId: string;
}

export type PurchaseData =
  | {
      ok: true;
      passengers: PassengerSummary[];
      cost: CostSummary;
      eligibility: PriorityEligibility;
      awaitingRelease: boolean;
    }
  | { ok: false; problem: Failure };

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
  gateway: PurchaseGateway = zincPurchaseGateway(accessToken, {
    passengers: 'passengers',
    cost: 'cost',
    priority: 'priority',
    schedule: 'schedule',
  }),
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

  const timetable = await gateway.timetable(direction);
  const times = timetable.ok ? timetable.data : [];
  if (times.length > 0 && !times.includes(time)) return back(date, direction);
  return null;
}

/**
 * Staff reading ANOTHER user's passengers get them masked (name, passport): filling the form with those would book a
 * garbage passenger, so only whole rows are offered. A real name or passport never contains a mask character.
 */
export function bookable(rows: PassengerSummary[]): PassengerSummary[] {
  return rows.filter(p => !p.fullName.includes('*') && !p.passportNumber.includes('*'));
}

/** argon +page.ts load: passengers, the quote for THIS slot, priority eligibility, release state. */
export async function loadPurchase(
  accessToken: string,
  q: PurchaseQuery,
  opts: { isAdmin: boolean; ownUserId: string },
  injected?: PurchaseGateway,
): Promise<PurchaseData> {
  const t = await getTranslations('errors.load');
  const gateway =
    injected ??
    zincPurchaseGateway(accessToken, {
      passengers: t('passengers'),
      cost: t('cost'),
      priority: t('priority'),
      schedule: t('schedule'),
    });
  const slot = { date: q.date, time: q.time, direction: q.direction };

  const [passengers, cost, eligibility, schedule] = await Promise.all([
    // the saved passengers of the user this purchase is FOR (q.userId: the booker, or the user an admin buys for), never
    // every user's: asking without a user id would return all of them
    gateway.passengers(q.userId),
    // priced for THIS slot so the shown price is what zinc will charge
    gateway.quote(slot),
    // a bonus: on failure degrade to "not eligible", never block the purchase
    gateway.eligibility(slot),
    // pre-order notice only; quiet on failure
    gateway.scheduleOn(q.date),
  ]);
  if (!passengers.ok) return { ok: false, problem: passengers.problem };
  if (!cost.ok) return { ok: false, problem: cost.problem };
  if (!eligibility.ok) console.error(eligibility.problem);

  return {
    ok: true,
    passengers: bookable(passengers.data),
    cost: cost.data,
    eligibility: eligibility.ok
      ? eligibility.data
      : { eligible: false, fee: 0, free: false, slotCap: null, slotsLeft: null },
    awaitingRelease: schedule.ok ? isAwaitingRelease(indexSchedule(schedule.data), q.date, q.time, q.direction) : false,
  };
}
