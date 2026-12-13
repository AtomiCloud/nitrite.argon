import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { BookingPrincipalRes, BookingRes, PassengerPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, type ProblemDetails } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { dateSpan, indexSchedule, shouldLabelBooking, type ScheduleByDate } from '@/lib/release';
import { PAGE_SIZE, listRequest, type BookingFilters } from './list-query';

export type BookingListData =
  | {
      ok: true;
      bookings: BookingPrincipalRes[];
      /** a full page suggests more after it; a short page is the end */
      hasMore: boolean;
      /** ids of Pending bookings whose date/time KTMB has not released yet */
      awaitingRelease: string[];
      /** departure times of the filtered direction (for the time filter); [] when no direction */
      timings: string[];
      /** server clock at load (ms): the terminate cutoff is judged against it */
      loadedAt: number;
    }
  | { ok: false; problem: ProblemDetails };

/**
 * One schedule-range call covering min..max date of the Pending bookings
 * shown (never one call per booking). A failure just means no labels (argon).
 */
async function releaseSchedule(
  api: ReturnType<typeof zincApi>,
  bookings: BookingPrincipalRes[],
): Promise<ScheduleByDate | null> {
  const span = dateSpan(bookings.filter(b => b.status === 'Pending').flatMap(b => (b.date ? [b.date] : [])));
  if (span == null) return null;
  const r = await callApi(() => api.vScheduleRangeDetail(span.from, span.to, '1'), 'schedule');
  if (!r.ok) {
    console.error(r.problem);
    return null;
  }
  return indexSchedule(r.data);
}

/** argon routes/bookings/+page.ts, plus the release labels and the time filter's options. */
export async function loadBookingList(accessToken: string, f: BookingFilters): Promise<BookingListData> {
  const t = await getTranslations('errors.load');
  const api = zincApi(accessToken);
  const [list, timing] = await Promise.all([
    callApi(() => api.vBookingDetail('1', listRequest(f)), t('bookings')),
    f.direction === '' ? Promise.resolve(null) : callApi(() => api.vTimingDetail(f.direction, '1'), t('timing')),
  ]);
  if (!list.ok) return { ok: false, problem: list.problem };

  const schedule = await releaseSchedule(api, list.data);
  const awaitingRelease = schedule == null ? [] : list.data.filter(b => shouldLabelBooking(b, schedule)).map(b => b.id);
  return {
    ok: true,
    bookings: list.data,
    hasMore: list.data.length === PAGE_SIZE,
    awaitingRelease,
    timings: timing?.ok ? (timing.data.principal.timings ?? []) : [],
    loadedAt: Date.now(),
  };
}

export type BookingDetailData =
  | { ok: true; booking: BookingRes; awaitingRelease: boolean; loadedAt: number }
  | { ok: false; problem: ProblemDetails };

/**
 * argon routes/bookings/[booking_id]/+page.ts. Non-admins scope the read to
 * their own id (zinc enforces it); admins omit it. The release label needs
 * its own schedule fetch for that date and only applies to Pending bookings.
 */
export async function loadBookingDetail(
  accessToken: string,
  bookingId: string,
  scope: { isAdmin: boolean; userId: string },
): Promise<BookingDetailData> {
  const t = await getTranslations('errors.load');
  const api = zincApi(accessToken);
  const r = await callApi(
    () => api.vBookingDetail2(bookingId, '1', { userId: scope.isAdmin ? undefined : scope.userId }),
    t('booking'),
  );
  if (!r.ok) return { ok: false, problem: r.problem };

  const b = r.data.principal;
  let awaitingRelease = false;
  if (b.status === 'Pending' && b.date) {
    const schedule = await releaseSchedule(api, [b]);
    awaitingRelease = schedule != null && shouldLabelBooking(b, schedule);
  }
  return { ok: true, booking: r.data, awaitingRelease, loadedAt: Date.now() };
}

export type PassengerListData =
  { ok: true; passengers: PassengerPrincipalRes[] } | { ok: false; problem: ProblemDetails };

/** argon routes/passengers/+page.ts */
export async function loadPassengers(
  accessToken: string,
  filter: { userId: string; search: string },
): Promise<PassengerListData> {
  const t = await getTranslations('errors.load');
  const api = zincApi(accessToken);
  const r = await callApi(
    () => api.vPassengerDetail('1', { UserId: filter.userId, Name: filter.search }),
    t('passengers'),
  );
  return r.ok ? { ok: true, passengers: r.data } : { ok: false, problem: r.problem };
}
