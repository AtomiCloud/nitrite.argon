import { describe, expect, it, vi } from 'vitest';
import { bookingApi, toBookingCountQuery, toBookingQueue, toFee, toKtmbCheck, toPriorityEligibility } from './api';
import { EMPTY_FILTERS } from './list-query';

const ok = (data: unknown) => Promise.resolve({ ok: true, data, status: 200 });
const fail = (status: number) =>
  Promise.reject({
    ok: false,
    data: null,
    status,
    statusText: 'x',
    error: {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found',
      title: 'Nope',
      status,
      detail: 'Gone',
    },
  });

const ktmbRes = {
  id: 'k1',
  bookingId: 'b1',
  status: 'Found',
  requestedAt: '2027-03-01T00:00:00Z',
  requestedBy: 'admin',
  checkedAt: '2027-03-01T00:00:05Z',
  ktmbBookingNo: 'KB',
  ktmbTicketNo: 'KT',
  claimedByBookingId: 'b2',
  claimedBySelf: false,
  error: null,
  extra: 'dropped',
};

describe('trips api mappers', () => {
  it('toBookingQueue copies the five queue fields', () => {
    // Arrange
    const res = { status: 'Pending', position: 3, total: 9, priorityTotal: 2, normalTotal: 7, other: 1 };
    // Act
    const r = toBookingQueue(res);
    // Assert
    expect(r).toEqual({ status: 'Pending', position: 3, total: 9, priorityTotal: 2, normalTotal: 7 });
  });

  it('toBookingQueue carries the place at each watched time, and nothing for an ordinary booking', () => {
    // Arrange
    const multi = {
      status: 'Pending',
      position: 4,
      total: 9,
      slots: [
        { time: '08:30:00', position: 4, total: 9 },
        { time: '09:00:00', position: null, total: null },
      ],
    };
    // Act
    const a = toBookingQueue(multi as never);
    const b = toBookingQueue({ status: 'Pending', position: 1, total: 1, slots: [] } as never);
    // Assert
    expect(a.slots).toEqual([
      { time: '08:30:00', position: 4, total: 9 },
      { time: '09:00:00', position: null, total: null },
    ]);
    expect('slots' in b).toBe(false);
  });

  it('toKtmbCheck maps every owned field and drops unknown ones', () => {
    // Arrange
    const expected = Object.fromEntries(Object.entries(ktmbRes).filter(([k]) => k !== 'extra'));
    // Act
    const r = toKtmbCheck(ktmbRes);
    // Assert
    expect(r).toEqual(expected);
  });

  it('toFee maps percentage, flat amount and cap', () => {
    // Arrange
    const res = { percentage: 4, flatAmount: 2, cap: null };
    // Act
    const r = toFee(res);
    // Assert
    expect(r).toEqual({ percentage: 4, flatAmount: 2, cap: null });
  });

  it('toPriorityEligibility keeps the five fields the dialog reads and drops policyName', () => {
    // Arrange
    const res = { eligible: true, fee: 1.5, free: false, slotCap: 4, slotsLeft: 1, policyName: 'peak' };
    // Act
    const r = toPriorityEligibility(res);
    // Assert
    expect(r).toEqual({ eligible: true, fee: 1.5, free: false, slotCap: 4, slotsLeft: 1 });
  });

  it('toBookingCountQuery: same filters, no paging or sort', () => {
    // Arrange
    const filters = { ...EMPTY_FILTERS, status: 'Pending', sortBy: 'Timing' as const, page: 4 };
    // Act
    const r = toBookingCountQuery(filters);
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

describe('bookingApi', () => {
  it('revert forces the revert and discards the body', async () => {
    // Arrange
    const client = { vBookingRevertCreate: vi.fn(() => ok({ id: 'b1' })) };
    // Act
    const r = await bookingApi(client as never).revert('b1', 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client.vBookingRevertCreate).toHaveBeenCalledWith('b1', '1.0', { force: true });
  });

  it('cancel, terminate and prioritize forward the owner scope', async () => {
    // Arrange
    const client = {
      vBookingCancelCreate: vi.fn(() => ok({})),
      vBookingTerminateCreate: vi.fn(() => ok({})),
      vBookingPrioritizeCreate: vi.fn(() => ok({})),
    };
    const api = bookingApi(client as never);
    // Act
    const results = [
      await api.cancel('b1', { userId: 'u1' }, 'f'),
      await api.terminate('b1', {}, 'f'),
      await api.prioritize('b1', { userId: 'u1' }, 'f'),
    ];
    // Assert
    expect(results).toEqual([
      { ok: true, data: null },
      { ok: true, data: null },
      { ok: true, data: null },
    ]);
    expect(client.vBookingCancelCreate).toHaveBeenCalledWith('b1', '1.0', { userId: 'u1' });
    expect(client.vBookingTerminateCreate).toHaveBeenCalledWith('b1', '1.0', {});
    expect(client.vBookingPrioritizeCreate).toHaveBeenCalledWith('b1', '1', { userId: 'u1' });
  });

  it('prioritize sends the approved boost fee', async () => {
    // Arrange
    const client = { vBookingPrioritizeCreate: vi.fn(() => ok({})) };
    // Act
    await bookingApi(client as never).prioritize('b1', { userId: 'u1' }, 'f', '2.5');
    // Assert
    expect(client.vBookingPrioritizeCreate).toHaveBeenCalledWith('b1', '1', {
      userId: 'u1',
      expectedPriorityFee: '2.5',
    });
  });

  it('complete picks the collecting or the held endpoint', async () => {
    // Arrange
    const client = {
      vBookingCompleteCreate: vi.fn(() => ok({})),
      vBookingCompleteNoCollectCreate: vi.fn(() => ok({})),
    };
    const api = bookingApi(client as never);
    const file = new File(['x'], 't.pdf');
    const c = { file, bookingNo: 'B', ticketNo: 'T' };
    // Act
    await api.complete('b1', c, true, 'f');
    await api.complete('b1', c, false, 'f');
    // Assert
    expect(client.vBookingCompleteCreate).toHaveBeenCalledWith(
      'b1',
      '1.0',
      { file },
      { bookingNo: 'B', ticketNo: 'T' },
    );
    expect(client.vBookingCompleteNoCollectCreate).toHaveBeenCalledWith(
      'b1',
      '1.0',
      { file },
      { bookingNo: 'B', ticketNo: 'T' },
    );
  });

  it('queue maps the response to the owned model', async () => {
    // Arrange
    const client = { vBookingQueueDetail: vi.fn(() => ok({ position: 2, total: 5, junk: 1 })) };
    // Act
    const r = await bookingApi(client as never).queue('b1', { userId: 'u1' }, 'f');
    // Assert
    expect(r).toEqual({
      ok: true,
      data: { status: undefined, position: 2, total: 5, priorityTotal: undefined, normalTotal: undefined },
    });
    expect(client.vBookingQueueDetail).toHaveBeenCalledWith('b1', '1', { userId: 'u1' });
  });

  it('ktmbCheck returns the mapped check, and a notFound failure for "never checked"', async () => {
    // Arrange
    const found = { vBookingKtmbCheckDetail: vi.fn(() => ok(ktmbRes)) };
    const never = { vBookingKtmbCheckDetail: vi.fn(() => fail(404)) };
    // Act
    const a = await bookingApi(found as never).ktmbCheck('b1', '');
    const b = await bookingApi(never as never).ktmbCheck('b1', '');
    // Assert
    expect(a.ok && a.data.ktmbTicketNo).toBe('KT');
    expect(b).toMatchObject({ ok: false, problem: { kind: 'notFound' } });
  });

  it('requestKtmbCheck maps the created check', async () => {
    // Arrange
    const client = { vBookingKtmbCheckCreate: vi.fn(() => ok(ktmbRes)) };
    // Act
    const r = await bookingApi(client as never).requestKtmbCheck('b1', '');
    // Assert
    expect(r.ok && r.data.id).toBe('k1');
    expect(client.vBookingKtmbCheckCreate).toHaveBeenCalledWith('b1', '1');
  });

  it('priorityEligibility uses the booking-scoped route first', async () => {
    // Arrange
    const client = {
      vBookingPriorityEligibilityDetail2: vi.fn(() => ok({ eligible: true, fee: 2 })),
      vBookingPriorityEligibilityDetail: vi.fn(() => ok({ eligible: false })),
    };
    // Act
    const r = await bookingApi(client as never).priorityEligibility('b1', { userId: 'u1' }, 'f');
    // Assert
    expect(r.ok && r.data.fee).toBe(2);
    expect(client.vBookingPriorityEligibilityDetail).not.toHaveBeenCalled();
  });

  it('priorityEligibility falls back to the generic route on an older zinc', async () => {
    // Arrange
    const client = {
      vBookingPriorityEligibilityDetail2: vi.fn(() => fail(404)),
      vBookingPriorityEligibilityDetail: vi.fn(() => ok({ eligible: true, fee: null })),
    };
    // Act
    const r = await bookingApi(client as never).priorityEligibility('b1', {}, 'f');
    // Assert
    expect(r).toMatchObject({ ok: true, data: { eligible: true, fee: null } });
    expect(client.vBookingPriorityEligibilityDetail).toHaveBeenCalledWith('1');
  });

  it('terminationFee maps the fee rule', async () => {
    // Arrange
    const client = { vFeeDetail: vi.fn(() => ok({ percentage: 5, flatAmount: 1, cap: 20 })) };
    // Act
    const r = await bookingApi(client as never).terminationFee('f');
    // Assert
    expect(r).toEqual({ ok: true, data: { percentage: 5, flatAmount: 1, cap: 20 } });
    expect(client.vFeeDetail).toHaveBeenCalledWith('Termination', '1.0');
  });

  it('searchCount unwraps the total', async () => {
    // Arrange
    const client = { vBookingSearchCountDetail: vi.fn(() => ok({ total: 42 })) };
    // Act
    const r = await bookingApi(client as never).searchCount({ ...EMPTY_FILTERS, status: 'Pending' }, 'f');
    // Assert
    expect(r).toEqual({ ok: true, data: 42 });
    expect(client.vBookingSearchCountDetail).toHaveBeenCalledWith('1', expect.objectContaining({ Status: 'Pending' }));
  });
});
