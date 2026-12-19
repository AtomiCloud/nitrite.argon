import { describe, expect, it, vi } from 'vitest';
import { EMPTY_FILTERS } from './list-query';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/api/server', () => ({ zincApi: () => ({}) }));

const {
  toBooking,
  toBookingListQuery,
  toBookingPassenger,
  toBookingUser,
  toBookingWithUser,
  toPassenger,
  zincTripsGatewayFor,
} = await import('./gateway');

const ok = (data: unknown) => Promise.resolve({ ok: true, data, status: 200 });
const messages = { bookings: 'b', timing: 't', schedule: 's', booking: 'bk', passengers: 'p' };

const bookingRes = {
  id: 'b1',
  userId: 'u1',
  date: '10-03-2027',
  time: '08:00:00',
  direction: 'WToJ',
  passenger: { fullName: 'Tan', gender: 'M', passportExpiry: '05-01-2030', passportNumber: 'K1' },
  createdAt: '2027-03-01T00:00:00Z',
  completedAt: '2027-03-02T00:00:00Z',
  ticketLink: 'https://t',
  ticketNo: 'T1',
  bookingNo: 'B1',
  status: 'Completed',
  priority: true,
  recoveryRetries: 2,
  firstRecoveringAt: '2027-03-01T01:00:00Z',
  extraTransportField: 'dropped',
};

describe('trips gateway mappers', () => {
  it('toBookingPassenger copies the four passenger fields', () => {
    // Arrange
    const res = { fullName: 'Tan', gender: 'M', passportExpiry: '05-01-2030', passportNumber: 'K1', other: 1 };
    // Act
    const r = toBookingPassenger(res);
    // Assert
    expect(r).toEqual({ fullName: 'Tan', gender: 'M', passportExpiry: '05-01-2030', passportNumber: 'K1' });
  });

  it('toBooking carries the several-times fields only when zinc sent them', () => {
    // Arrange
    const multi = {
      ...bookingRes,
      slotOptions: ['08:30:00', '09:00:00', '09:30:00'],
      acceptedTimes: ['09:00:00'],
      partyId: 'p1',
      payStartedAt: '2027-03-09T08:00:00Z',
    };
    // Act
    const m = toBooking(multi as never);
    const ordinary = toBooking(bookingRes);
    // Assert
    expect(m).toMatchObject({
      slotOptions: ['08:30:00', '09:00:00', '09:30:00'],
      acceptedTimes: ['09:00:00'],
      partyId: 'p1',
      payStartedAt: '2027-03-09T08:00:00Z',
    });
    for (const k of ['slotOptions', 'acceptedTimes', 'partyId', 'payStartedAt']) expect(k in ordinary).toBe(false);
  });

  it('toBooking maps every owned field and drops unknown transport fields', () => {
    // Arrange
    const res = bookingRes;
    // Act
    const r = toBooking(res);
    // Assert
    expect(r).toEqual({
      id: 'b1',
      userId: 'u1',
      date: '10-03-2027',
      time: '08:00:00',
      direction: 'WToJ',
      passenger: { fullName: 'Tan', gender: 'M', passportExpiry: '05-01-2030', passportNumber: 'K1' },
      createdAt: '2027-03-01T00:00:00Z',
      completedAt: '2027-03-02T00:00:00Z',
      ticketLink: 'https://t',
      ticketNo: 'T1',
      bookingNo: 'B1',
      status: 'Completed',
      priority: true,
      recoveryRetries: 2,
      firstRecoveringAt: '2027-03-01T01:00:00Z',
    });
  });

  it('toBooking carries the payment method and nothing zinc does not return (CARD-V1 6.5)', () => {
    // Arrange: a card booking as real zinc sends it: paymentMethod and status, no payment/charge/refund object
    const res = { ...bookingRes, paymentMethod: 'card' };
    // Act
    const r = toBooking(res);
    // Assert
    expect(r.paymentMethod).toBe('card');
    expect(r).not.toHaveProperty('payment');
  });

  it('toBooking carries the card payment summary field by field', () => {
    // Arrange
    const res = {
      ...bookingRes,
      paymentMethod: 'card',
      paymentState: 'Captured',
      paymentAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
      refundState: 'Pending',
      refundAmount: 5.8,
    };
    // Act
    const r = toBooking(res);
    // Assert
    expect(r).toMatchObject({
      paymentState: 'Captured',
      paymentAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
      refundState: 'Pending',
      refundAmount: 5.8,
    });
  });

  it('toBooking keeps null/undefined optional fields as they came', () => {
    // Arrange
    const res = { id: 'b2', passenger: {}, createdAt: 'c', priority: false, status: null };
    // Act
    const r = toBooking(res as never);
    // Assert
    expect(r).toMatchObject({ id: 'b2', status: null, priority: false, passenger: {} });
    expect(r.date).toBeUndefined();
  });

  it('toBookingUser keeps id, username and email only', () => {
    // Arrange
    const res = {
      id: 'u1',
      username: 'tan',
      email: 't@x.io',
      roles: ['admin'],
      emailVerified: true,
      marketingConsent: false,
      marketingConsentAt: null,
    };
    // Act
    const r = toBookingUser(res);
    // Assert
    expect(r).toEqual({ id: 'u1', username: 'tan', email: 't@x.io' });
  });

  it('toBookingWithUser maps the principal to booking and carries the user', () => {
    // Arrange
    const res = { principal: bookingRes, user: { id: 'u1', username: 'tan' } };
    // Act
    const r = toBookingWithUser(res as never);
    // Assert
    expect(r.booking.id).toBe('b1');
    expect(r.user).toEqual({ id: 'u1', username: 'tan', email: undefined });
  });

  it('toPassenger maps the saved passenger fields', () => {
    // Arrange
    const res = {
      id: 'p1',
      userId: 'u1',
      fullName: 'Tan',
      gender: 'F',
      passportExpiry: 'e',
      passportNumber: 'K2',
      x: 1,
    };
    // Act
    const r = toPassenger(res);
    // Assert
    expect(r).toEqual({
      id: 'p1',
      userId: 'u1',
      fullName: 'Tan',
      gender: 'F',
      passportExpiry: 'e',
      passportNumber: 'K2',
    });
  });

  it('toBookingListQuery: 20 per page, Skip from the page, SortBy only when set', () => {
    // Arrange
    const sorted = { ...EMPTY_FILTERS, sortBy: 'FulfilTime' as const };
    // Act
    const thirdPage = toBookingListQuery({ ...EMPTY_FILTERS, page: 3 });
    const unsorted = toBookingListQuery(EMPTY_FILTERS);
    const withSort = toBookingListQuery(sorted);
    // Assert
    expect(thirdPage).toMatchObject({ Limit: 20, Skip: 40, UserId: '' });
    expect('SortBy' in unsorted).toBe(false);
    expect(withSort.SortBy).toBe('FulfilTime');
  });
});

describe('zincTripsGatewayFor', () => {
  it('maps the booking list and passes the list query', async () => {
    // Arrange
    const api = { vBookingDetail: vi.fn(() => ok([bookingRes])) };
    const gateway = zincTripsGatewayFor(api as never, messages);
    // Act
    const r = await gateway.bookingList({ ...EMPTY_FILTERS, status: 'Pending' });
    // Assert
    expect(r.ok && r.data[0]).toEqual(toBooking(bookingRes));
    expect(api.vBookingDetail).toHaveBeenCalledWith('1', expect.objectContaining({ Status: 'Pending', Limit: 20 }));
  });

  it('maps the booking detail and forwards the owner scope', async () => {
    // Arrange
    const api = { vBookingDetail2: vi.fn(() => ok({ principal: bookingRes, user: { id: 'u1' } })) };
    const gateway = zincTripsGatewayFor(api as never, messages);
    // Act
    const r = await gateway.bookingDetail('b1', { userId: 'u1' });
    // Assert
    expect(r.ok && r.data.booking.id).toBe('b1');
    expect(api.vBookingDetail2).toHaveBeenCalledWith('b1', '1', { userId: 'u1' });
  });

  it('maps passengers and falls back to [] timings', async () => {
    // Arrange
    const api = {
      vPassengerDetail: vi.fn(() => ok([{ id: 'p1', fullName: 'Tan' }])),
      vTimingDetail: vi.fn(() => ok({ principal: {} })),
    };
    const gateway = zincTripsGatewayFor(api as never, messages);
    // Act
    const passengers = await gateway.passengers({ userId: 'u1', search: 'ta' });
    const timings = await gateway.timings('WToJ');
    // Assert
    expect(passengers.ok && passengers.data).toEqual([toPassenger({ id: 'p1', fullName: 'Tan' })]);
    expect(api.vPassengerDetail).toHaveBeenCalledWith('1', { UserId: 'u1', Name: 'ta' });
    expect(timings).toEqual({ ok: true, data: [] });
  });

  it('passes a failure through unmapped', async () => {
    // Arrange
    const api = { vBookingDetail: vi.fn(() => Promise.reject(new Error('boom'))) };
    const gateway = zincTripsGatewayFor(api as never, messages);
    // Act
    const r = await gateway.bookingList(EMPTY_FILTERS);
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { message: expect.stringContaining('b') } });
  });
});

describe('scheduleRange mapping (ARGON-02)', () => {
  it('returns the schedules-owned model, not the generated rows', async () => {
    // Arrange
    const row = { date: '10-03-2027', confirmed: true, jToWExcluded: ['09:00:00'], wToJExcluded: null, leaked: 'x' };
    const api = { vScheduleRangeDetail: () => ok([row]) };
    // Act
    const r = await zincTripsGatewayFor(api as never, messages).scheduleRange('10-03-2027', '10-03-2027');
    // Assert
    expect(r).toEqual({
      ok: true,
      data: [{ date: '10-03-2027', confirmed: true, jToWExcluded: ['09:00:00'], wToJExcluded: null }],
    });
  });
});
