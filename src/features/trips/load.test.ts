import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));
vi.mock('./gateway', () => ({ zincTripsGateway: () => ({}) }));

const { loadBookingDetail, loadBookingList, loadPassengers } = await import('./load');
type Gateway = NonNullable<Parameters<typeof loadBookingList>[2]>;

const ok = <T>(data: T) => ({ ok: true as const, data });
const failure = { kind: 'unavailable' as const, code: 'x', status: 503, title: 'Down', message: 'Down' };
const filters = {
  userId: '',
  date: '',
  direction: 'WToJ' as const,
  status: '',
  time: '',
  sortBy: 'date' as never,
  passengerName: '',
  passportNumber: '',
  multiSlot: '' as const,
  partyId: '',
  page: 1,
};

function gateway(over: Partial<Gateway> = {}): Gateway {
  return {
    bookingList: async () => ok([{ id: 'b1', status: 'Completed' }] as never),
    timings: async () => ok(['08:00:00']),
    scheduleRange: async () => ok([]),
    bookingDetail: async () => ok({ booking: { id: 'b1', status: 'Completed' } } as never),
    passengers: async () => ok([{ id: 'p1' }] as never),
    ...over,
  };
}

describe('trips loaders with an injected gateway', () => {
  it('lists bookings with the direction timings', async () => {
    // Arrange
    const g = gateway();
    // Act
    const r = await loadBookingList('t', filters, g);
    // Assert
    expect(r).toMatchObject({ ok: true, hasMore: false, timings: ['08:00:00'], awaitingRelease: [] });
  });

  it('returns the typed failure when the list fails', async () => {
    // Arrange
    const g = gateway({ bookingList: async () => ({ ok: false, problem: failure }) });
    // Act
    const r = await loadBookingList('t', filters, g);
    // Assert
    expect(r).toEqual({ ok: false, problem: failure });
  });

  it('keeps the list when the release schedule read fails (labels are optional)', async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const g = gateway({
      bookingList: async () => ok([{ id: 'b1', status: 'Pending', date: '10-03-2027' }] as never),
      scheduleRange: async () => ({ ok: false, problem: failure }),
    });
    // Act
    const r = await loadBookingList('t', filters, g);
    // Assert
    expect(r.ok && r.awaitingRelease).toEqual([]);
  });

  it('scopes a non-admin booking read to their own id and leaves admins unscoped', async () => {
    // Arrange
    const bookingDetail = vi.fn(async () => ok({ booking: { id: 'b1', status: 'Completed' } } as never));
    const g = gateway({ bookingDetail });
    // Act
    await loadBookingDetail('t', 'b1', { isAdmin: false, userId: 'me' }, g);
    await loadBookingDetail('t', 'b1', { isAdmin: true, userId: 'me' }, g);
    // Assert
    expect(bookingDetail.mock.calls).toEqual([
      ['b1', { userId: 'me' }],
      ['b1', { userId: undefined }],
    ]);
  });

  it('maps the passenger list', async () => {
    // Arrange
    const g = gateway();
    // Act
    const r = await loadPassengers('t', { userId: 'u', search: '' }, g);
    // Assert
    expect(r).toEqual({ ok: true, passengers: [{ id: 'p1' }] });
  });
});
