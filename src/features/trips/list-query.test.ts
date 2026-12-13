import { describe, expect, it } from 'vitest';
import {
  ELLIPSIS,
  EMPTY_FILTERS,
  bookingsHref,
  countRequest,
  countSignature,
  listRequest,
  pageItems,
  parseFilters,
  parsePage,
  totalPages,
  withFilter,
} from './list-query';

describe('parsePage', () => {
  it('invalid, zero or negative → 1', () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage('abc')).toBe(1);
    expect(parsePage('0')).toBe(1);
    expect(parsePage('-3')).toBe(1);
    expect(parsePage('7')).toBe(7);
  });
});

describe('parseFilters', () => {
  it('reads every argon query param', () => {
    const f = parseFilters({
      userId: 'u1',
      date: '14-02-2027',
      direction: 'JToW',
      status: 'Pending',
      time: '09:30:00',
      sortBy: 'BuyTime',
      passengerName: 'tan',
      passportNumber: 'K12',
      page: '3',
    });
    expect(f).toEqual({
      userId: 'u1',
      date: '14-02-2027',
      direction: 'JToW',
      status: 'Pending',
      time: '09:30:00',
      sortBy: 'BuyTime',
      passengerName: 'tan',
      passportNumber: 'K12',
      page: 3,
    });
  });
  it('drops garbage (bad date/direction/time/sort) instead of passing it to zinc', () => {
    const f = parseFilters({ date: '31-02-2027', direction: 'up', time: '9am', sortBy: 'DROP' });
    expect(f).toEqual(EMPTY_FILTERS);
  });
  it('takes the first value of a repeated param', () => {
    expect(parseFilters({ status: ['Completed', 'Pending'] }).status).toBe('Completed');
  });
});

describe('filters → URL', () => {
  it('omits empty filters and page 1', () => {
    expect(bookingsHref(EMPTY_FILTERS)).toBe('/bookings');
    expect(bookingsHref({ ...EMPTY_FILTERS, userId: 'u1', status: 'Pending' })).toBe(
      '/bookings?userId=u1&status=Pending',
    );
  });
  it('encodes values (names with spaces, times with colons)', () => {
    expect(bookingsHref({ ...EMPTY_FILTERS, passengerName: 'TAN AH KOW', time: '09:30:00' })).toBe(
      '/bookings?time=09%3A30%3A00&passengerName=TAN+AH+KOW',
    );
  });
  it('writes page only above 1', () => {
    expect(bookingsHref({ ...EMPTY_FILTERS, page: 4 })).toBe('/bookings?page=4');
  });
});

describe('withFilter', () => {
  const base = { ...EMPTY_FILTERS, userId: 'u1', status: 'Pending', page: 5 };
  it('any filter change resets to page 1', () => {
    expect(withFilter(base, { status: 'Completed' }).page).toBe(1);
    expect(withFilter(base, { sortBy: 'Timing' }).page).toBe(1);
  });
  it('changing or clearing the direction drops the departure time', () => {
    const f = { ...base, direction: 'WToJ' as const, time: '09:30:00' };
    expect(withFilter(f, { direction: 'JToW' }).time).toBe('');
    expect(withFilter(f, { direction: '' }).time).toBe('');
    expect(withFilter(f, { status: 'Completed' }).time).toBe('09:30:00');
  });
});

describe('count signature', () => {
  it('ignores page and sort, but not search filters', () => {
    const a = { ...EMPTY_FILTERS, status: 'Pending' };
    expect(countSignature({ ...a, page: 9, sortBy: 'Timing' })).toBe(countSignature(a));
    expect(countSignature({ ...a, status: 'Completed' })).not.toBe(countSignature(a));
    expect(countSignature({ ...a, passengerName: 'x' })).not.toBe(countSignature(a));
  });
});

describe('zinc requests', () => {
  it('list: 20 per page, Skip from page, SortBy only when set', () => {
    expect(listRequest({ ...EMPTY_FILTERS, page: 3 })).toMatchObject({ Limit: 20, Skip: 40, UserId: '' });
    expect('SortBy' in listRequest(EMPTY_FILTERS)).toBe(false);
    expect(listRequest({ ...EMPTY_FILTERS, sortBy: 'FulfilTime' }).SortBy).toBe('FulfilTime');
  });
  it('count: same filters, no paging or sort', () => {
    const r = countRequest({ ...EMPTY_FILTERS, status: 'Pending', sortBy: 'Timing', page: 4 });
    expect(r).toEqual({
      UserId: '',
      Date: '',
      Direction: '',
      Status: 'Pending',
      Time: '',
      PassengerName: '',
      PassportNumber: '',
    });
  });
});

describe('pagination', () => {
  it('totalPages is at least 1', () => {
    expect(totalPages(0)).toBe(1);
    expect(totalPages(20)).toBe(1);
    expect(totalPages(21)).toBe(2);
  });
  it('pageItems: current ±2 plus first/last with gaps', () => {
    expect(pageItems(7, 14)).toEqual([1, ELLIPSIS, 5, 6, 7, 8, 9, ELLIPSIS, 14]);
    expect(pageItems(1, 3)).toEqual([1, 2, 3]);
    expect(pageItems(1, 1)).toEqual([1]);
    expect(pageItems(3, 6)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
