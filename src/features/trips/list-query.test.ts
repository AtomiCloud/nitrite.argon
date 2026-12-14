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
    // Arrange: inputs are inline
    // Act
    const missing = parsePage(undefined);
    const text = parsePage('abc');
    const zero = parsePage('0');
    const negative = parsePage('-3');
    const seven = parsePage('7');
    // Assert
    expect(missing).toBe(1);
    expect(text).toBe(1);
    expect(zero).toBe(1);
    expect(negative).toBe(1);
    expect(seven).toBe(7);
  });
});

describe('parseFilters', () => {
  it('reads every argon query param', () => {
    // Arrange: inputs are inline
    // Act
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
    // Assert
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
    // Arrange: inputs are inline
    // Act
    const f = parseFilters({ date: '31-02-2027', direction: 'up', time: '9am', sortBy: 'DROP' });
    // Assert
    expect(f).toEqual(EMPTY_FILTERS);
  });
  it('takes the first value of a repeated param', () => {
    // Arrange: inputs are inline
    // Act
    const f = parseFilters({ status: ['Completed', 'Pending'] });
    // Assert
    expect(f.status).toBe('Completed');
  });
});

describe('filters → URL', () => {
  it('omits empty filters and page 1', () => {
    // Arrange: inputs are inline
    // Act
    const bare = bookingsHref(EMPTY_FILTERS);
    const filtered = bookingsHref({ ...EMPTY_FILTERS, userId: 'u1', status: 'Pending' });
    // Assert
    expect(bare).toBe('/bookings');
    expect(filtered).toBe('/bookings?userId=u1&status=Pending');
  });
  it('encodes values (names with spaces, times with colons)', () => {
    // Arrange: inputs are inline
    // Act
    const href = bookingsHref({ ...EMPTY_FILTERS, passengerName: 'TAN AH KOW', time: '09:30:00' });
    // Assert
    expect(href).toBe('/bookings?time=09%3A30%3A00&passengerName=TAN+AH+KOW');
  });
  it('writes page only above 1', () => {
    // Arrange: inputs are inline
    // Act
    const href = bookingsHref({ ...EMPTY_FILTERS, page: 4 });
    // Assert
    expect(href).toBe('/bookings?page=4');
  });
});

describe('withFilter', () => {
  const base = { ...EMPTY_FILTERS, userId: 'u1', status: 'Pending', page: 5 };
  it('any filter change resets to page 1', () => {
    // Arrange: `base` is the shared filter state above
    // Act
    const statusChanged = withFilter(base, { status: 'Completed' });
    const sortChanged = withFilter(base, { sortBy: 'Timing' });
    // Assert
    expect(statusChanged.page).toBe(1);
    expect(sortChanged.page).toBe(1);
  });
  it('changing or clearing the direction drops the departure time', () => {
    // Arrange
    const f = { ...base, direction: 'WToJ' as const, time: '09:30:00' };
    // Act
    const directionChanged = withFilter(f, { direction: 'JToW' });
    const directionCleared = withFilter(f, { direction: '' });
    const statusChanged = withFilter(f, { status: 'Completed' });
    // Assert
    expect(directionChanged.time).toBe('');
    expect(directionCleared.time).toBe('');
    expect(statusChanged.time).toBe('09:30:00');
  });
});

describe('count signature', () => {
  it('ignores page and sort, but not search filters', () => {
    // Arrange
    const a = { ...EMPTY_FILTERS, status: 'Pending' };
    // Act
    const pagedAndSorted = countSignature({ ...a, page: 9, sortBy: 'Timing' });
    const statusChanged = countSignature({ ...a, status: 'Completed' });
    const searched = countSignature({ ...a, passengerName: 'x' });
    // Assert
    expect(pagedAndSorted).toBe(countSignature(a));
    expect(statusChanged).not.toBe(countSignature(a));
    expect(searched).not.toBe(countSignature(a));
  });
});

describe('zinc requests', () => {
  it('list: 20 per page, Skip from page, SortBy only when set', () => {
    // Arrange: inputs are inline
    // Act
    const thirdPage = listRequest({ ...EMPTY_FILTERS, page: 3 });
    const unsorted = listRequest(EMPTY_FILTERS);
    const sorted = listRequest({ ...EMPTY_FILTERS, sortBy: 'FulfilTime' });
    // Assert
    expect(thirdPage).toMatchObject({ Limit: 20, Skip: 40, UserId: '' });
    expect('SortBy' in unsorted).toBe(false);
    expect(sorted.SortBy).toBe('FulfilTime');
  });
  it('count: same filters, no paging or sort', () => {
    // Arrange: inputs are inline
    // Act
    const r = countRequest({ ...EMPTY_FILTERS, status: 'Pending', sortBy: 'Timing', page: 4 });
    // Assert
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
    // Arrange: inputs are inline
    // Act
    const empty = totalPages(0);
    const onePage = totalPages(20);
    const overOnePage = totalPages(21);
    // Assert
    expect(empty).toBe(1);
    expect(onePage).toBe(1);
    expect(overOnePage).toBe(2);
  });
  it('pageItems: current ±2 plus first/last with gaps', () => {
    // Arrange: inputs are inline
    // Act
    const middle = pageItems(7, 14);
    const whole = pageItems(1, 3);
    const single = pageItems(1, 1);
    const all = pageItems(3, 6);
    // Assert
    expect(middle).toEqual([1, ELLIPSIS, 5, 6, 7, 8, 9, ELLIPSIS, 14]);
    expect(whole).toEqual([1, 2, 3]);
    expect(single).toEqual([1]);
    expect(all).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
