import 'server-only';
import type { Api } from '@/lib/api/core/Api';
import type {
  BookingPassengerRes,
  BookingPrincipalRes,
  BookingRes,
  PassengerPrincipalRes,
  UserPrincipalRes,
} from '@/lib/api/core/data-contracts';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { toDaySchedule } from '@/features/schedules/mappers';
import type { DaySchedule } from '@/features/schedules/model';
import { PAGE_SIZE, slotQuery, type BookingFilters } from './list-query';
import type { Booking, BookingWithUser, BookingPassenger, BookingUser, Passenger } from './model';

/** What the trips loaders need from the outside world; zinc implements it, tests inject fakes. */
export interface TripsGateway {
  bookingList(filters: BookingFilters): Promise<ApiResult<Booking[]>>;
  timings(direction: 'WToJ' | 'JToW'): Promise<ApiResult<string[]>>;
  scheduleRange(from: string, to: string): Promise<ApiResult<DaySchedule[]>>;
  bookingDetail(id: string, scope: { userId?: string }): Promise<ApiResult<BookingWithUser>>;
  passengers(filter: { userId: string; search: string }): Promise<ApiResult<Passenger[]>>;
}

export interface TripsMessages {
  bookings: string;
  timing: string;
  schedule: string;
  booking: string;
  passengers: string;
}

function map<A, B>(r: ApiResult<A>, f: (a: A) => B): ApiResult<B> {
  return r.ok ? { ok: true, data: f(r.data) } : r;
}

export function toBookingPassenger(res: BookingPassengerRes): BookingPassenger {
  return {
    fullName: res.fullName,
    gender: res.gender,
    passportExpiry: res.passportExpiry,
    passportNumber: res.passportNumber,
  };
}

/** zinc's several-times fields: present on those bookings only (the generated client does not know them yet). */
type WireSlots = {
  slotOptions?: string[] | null;
  acceptedTimes?: string[] | null;
  partyId?: string | null;
  payStartedAt?: string | null;
  paymentAttemptId?: string | null;
};

const times = (v: unknown): string[] | undefined =>
  Array.isArray(v) && v.length > 0 ? v.filter((x): x is string => typeof x === 'string') : undefined;

export function toBooking(res: BookingPrincipalRes): Booking {
  const w = res as BookingPrincipalRes & WireSlots;
  return {
    id: res.id,
    userId: res.userId,
    date: res.date,
    time: res.time,
    direction: res.direction,
    passenger: toBookingPassenger(res.passenger ?? {}),
    createdAt: res.createdAt,
    completedAt: res.completedAt,
    ticketLink: res.ticketLink,
    ticketNo: res.ticketNo,
    bookingNo: res.bookingNo,
    status: res.status,
    priority: res.priority,
    recoveryRetries: res.recoveryRetries,
    firstRecoveringAt: res.firstRecoveringAt,
    paymentMethod: res.paymentMethod,
    paymentState: res.paymentState,
    paymentAmount: res.paymentAmount,
    cardBrand: res.cardBrand,
    cardLast4: res.cardLast4,
    refundState: res.refundState,
    refundAmount: res.refundAmount,
    // left out entirely on an ordinary booking
    ...(times(w.slotOptions) ? { slotOptions: times(w.slotOptions) } : {}),
    ...(times(w.acceptedTimes) ? { acceptedTimes: times(w.acceptedTimes) } : {}),
    ...(w.partyId ? { partyId: w.partyId } : {}),
    ...(w.payStartedAt ? { payStartedAt: w.payStartedAt } : {}),
    ...(w.partyId || times(w.slotOptions) ? { paymentAttemptId: w.paymentAttemptId ?? null } : {}),
  };
}

export function toBookingUser(res: UserPrincipalRes): BookingUser {
  return { id: res.id, username: res.username, email: res.email };
}

export function toBookingWithUser(res: BookingRes): BookingWithUser {
  return { booking: toBooking(res.principal), user: toBookingUser(res.user ?? {}) };
}

export function toPassenger(res: PassengerPrincipalRes): Passenger {
  return {
    id: res.id,
    userId: res.userId,
    fullName: res.fullName,
    gender: res.gender,
    passportExpiry: res.passportExpiry,
    passportNumber: res.passportNumber,
  };
}

/** Owned list filters → zinc's list query (argon `+page.ts`). Empty filters stay as empty strings. */
export function toBookingListQuery(f: BookingFilters) {
  return {
    UserId: f.userId,
    Date: f.date,
    Direction: f.direction,
    Status: f.status,
    Time: f.time,
    PassengerName: f.passengerName,
    PassportNumber: f.passportNumber,
    ...slotQuery(f),
    ...(f.sortBy === '' ? {} : { SortBy: f.sortBy }),
    Limit: PAGE_SIZE,
    Skip: (f.page - 1) * PAGE_SIZE,
  };
}

export function zincTripsGatewayFor(api: Api<unknown>, m: TripsMessages): TripsGateway {
  return {
    bookingList: async f =>
      map(await callApi(() => api.vBookingDetail('1', toBookingListQuery(f)), m.bookings), rows =>
        rows.map(r => toBooking(r)),
      ),
    timings: async direction =>
      map(await callApi(() => api.vTimingDetail(direction, '1'), m.timing), t => t.principal.timings ?? []),
    scheduleRange: async (from, to) =>
      map(await callApi(() => api.vScheduleRangeDetail(from, to, '1'), m.schedule), rows => rows.map(toDaySchedule)),
    bookingDetail: async (id, scope) =>
      map(await callApi(() => api.vBookingDetail2(id, '1', scope), m.booking), toBookingWithUser),
    passengers: async f =>
      map(await callApi(() => api.vPassengerDetail('1', { UserId: f.userId, Name: f.search }), m.passengers), rows =>
        rows.map(toPassenger),
      ),
  };
}

export function zincTripsGateway(accessToken: string, m: TripsMessages): TripsGateway {
  return zincTripsGatewayFor(zincApi(accessToken), m);
}
