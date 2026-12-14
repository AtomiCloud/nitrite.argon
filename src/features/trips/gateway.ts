import 'server-only';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import type { DaySchedule } from '@/features/schedules/model';
import type { BookingFilters } from './list-query';
import { listRequest } from './list-query';
import type { BookingPrincipalRes, BookingRes, PassengerPrincipalRes } from './model';

/** What the trips loaders need from the outside world; zinc implements it, tests inject fakes. */
export interface TripsGateway {
  bookingList(filters: BookingFilters): Promise<ApiResult<BookingPrincipalRes[]>>;
  timings(direction: 'WToJ' | 'JToW'): Promise<ApiResult<string[]>>;
  scheduleRange(from: string, to: string): Promise<ApiResult<DaySchedule[]>>;
  bookingDetail(id: string, scope: { userId?: string }): Promise<ApiResult<BookingRes>>;
  passengers(filter: { userId: string; search: string }): Promise<ApiResult<PassengerPrincipalRes[]>>;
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

export function zincTripsGatewayFor(api: Api<unknown>, m: TripsMessages): TripsGateway {
  return {
    bookingList: f => callApi(() => api.vBookingDetail('1', listRequest(f)), m.bookings),
    timings: async direction =>
      map(await callApi(() => api.vTimingDetail(direction, '1'), m.timing), t => t.principal.timings ?? []),
    scheduleRange: (from, to) => callApi(() => api.vScheduleRangeDetail(from, to, '1'), m.schedule),
    bookingDetail: (id, scope) => callApi(() => api.vBookingDetail2(id, '1', scope), m.booking),
    passengers: f => callApi(() => api.vPassengerDetail('1', { UserId: f.userId, Name: f.search }), m.passengers),
  };
}

export function zincTripsGateway(accessToken: string, m: TripsMessages): TripsGateway {
  return zincTripsGatewayFor(zincApi(accessToken), m);
}
