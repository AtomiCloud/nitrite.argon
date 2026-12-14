import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { Failure } from '@/lib/api/problem';
import { dateSpan, indexSchedule, shouldLabelBooking, type ScheduleByDate } from '@/lib/release';
import { zincTripsGateway, type TripsGateway } from './gateway';
import { PAGE_SIZE, type BookingFilters } from './list-query';
import type { BookingPrincipalRes, BookingRes, PassengerPrincipalRes } from './model';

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
  | { ok: false; problem: Failure };

async function gatewayFor(accessToken: string, injected?: TripsGateway): Promise<TripsGateway> {
  if (injected) return injected;
  const t = await getTranslations('errors.load');
  return zincTripsGateway(accessToken, {
    bookings: t('bookings'),
    timing: t('timing'),
    schedule: 'schedule',
    booking: t('booking'),
    passengers: t('passengers'),
  });
}

/**
 * One schedule-range call covering min..max date of the Pending bookings
 * shown (never one call per booking). A failure just means no labels (argon).
 */
async function releaseSchedule(gateway: TripsGateway, bookings: BookingPrincipalRes[]): Promise<ScheduleByDate | null> {
  const span = dateSpan(bookings.filter(b => b.status === 'Pending').flatMap(b => (b.date ? [b.date] : [])));
  if (span == null) return null;
  const r = await gateway.scheduleRange(span.from, span.to);
  if (!r.ok) {
    console.error(r.problem);
    return null;
  }
  return indexSchedule(r.data);
}

/** argon routes/bookings/+page.ts, plus the release labels and the time filter's options. */
export async function loadBookingList(
  accessToken: string,
  f: BookingFilters,
  injected?: TripsGateway,
): Promise<BookingListData> {
  const gateway = await gatewayFor(accessToken, injected);
  const [list, timing] = await Promise.all([
    gateway.bookingList(f),
    f.direction === '' ? Promise.resolve(null) : gateway.timings(f.direction),
  ]);
  if (!list.ok) return { ok: false, problem: list.problem };

  const schedule = await releaseSchedule(gateway, list.data);
  const awaitingRelease = schedule == null ? [] : list.data.filter(b => shouldLabelBooking(b, schedule)).map(b => b.id);
  return {
    ok: true,
    bookings: list.data,
    hasMore: list.data.length === PAGE_SIZE,
    awaitingRelease,
    timings: timing?.ok ? timing.data : [],
    loadedAt: Date.now(),
  };
}

export type BookingDetailData =
  { ok: true; booking: BookingRes; awaitingRelease: boolean; loadedAt: number } | { ok: false; problem: Failure };

/**
 * argon routes/bookings/[booking_id]/+page.ts. Non-admins scope the read to
 * their own id (zinc enforces it); admins omit it. The release label needs
 * its own schedule fetch for that date and only applies to Pending bookings.
 */
export async function loadBookingDetail(
  accessToken: string,
  bookingId: string,
  scope: { isAdmin: boolean; userId: string },
  injected?: TripsGateway,
): Promise<BookingDetailData> {
  const gateway = await gatewayFor(accessToken, injected);
  const r = await gateway.bookingDetail(bookingId, { userId: scope.isAdmin ? undefined : scope.userId });
  if (!r.ok) return { ok: false, problem: r.problem };

  const b = r.data.principal;
  let awaitingRelease = false;
  if (b.status === 'Pending' && b.date) {
    const schedule = await releaseSchedule(gateway, [b]);
    awaitingRelease = schedule != null && shouldLabelBooking(b, schedule);
  }
  return { ok: true, booking: r.data, awaitingRelease, loadedAt: Date.now() };
}

export type PassengerListData = { ok: true; passengers: PassengerPrincipalRes[] } | { ok: false; problem: Failure };

/** argon routes/passengers/+page.ts */
export async function loadPassengers(
  accessToken: string,
  filter: { userId: string; search: string },
  injected?: TripsGateway,
): Promise<PassengerListData> {
  const gateway = await gatewayFor(accessToken, injected);
  const r = await gateway.passengers(filter);
  return r.ok ? { ok: true, passengers: r.data } : { ok: false, problem: r.problem };
}
