import { describe, expect, it, vi } from 'vitest';
import { purchaseApi } from './api';

const ok = (data: unknown) => Promise.resolve({ ok: true, data, status: 200 });
const bad = () =>
  Promise.reject({
    ok: false,
    data: null,
    status: 409,
    statusText: 'x',
    error: {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/invalid_booking_operation',
      title: 'Bad',
      status: 409,
      detail: 'Sold out',
    },
  });

const slot = { date: '11-03-2027', time: '08:30:00', direction: 'WToJ' };
const passenger = { fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: '05-01-2030' };

describe('purchaseApi', () => {
  it('reads the quote for the slot and maps it to the owned model', async () => {
    // Arrange
    const client = { vCostSummaryDetail: vi.fn(() => ok({ baseCost: 10, subtotal: 10, final: 10, quote: '10.00' })) };
    // Act
    const r = await purchaseApi(client as never).quote(slot, 'fail');
    // Assert
    expect(r).toEqual({
      ok: true,
      data: { baseCost: 10, policyLines: [], subtotal: 10, discounts: [], final: 10, quote: '10.00' },
    });
    expect(client.vCostSummaryDetail).toHaveBeenCalledWith('1', {
      Date: '11-03-2027',
      Time: '08:30:00',
      Direction: 'WToJ',
    });
  });

  it('saves a passenger under the user', async () => {
    // Arrange
    const client = { vPassengerCreate: vi.fn(() => ok({ id: 'p' })) };
    // Act
    const r = await purchaseApi(client as never).savePassenger('u1', passenger, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client.vPassengerCreate).toHaveBeenCalledWith('u1', '1.0', passenger);
  });

  it.each([
    ['a body that is not JSON (the client hands back null)', null],
    ['a body without an id', {}],
    ['an id that is not a string', { id: 7 }],
    ['an empty id', { id: '' }],
  ])('a 200 with %s is an unknown outcome, not a booking and not a crash', async (_n, data) => {
    // Arrange
    const client = { vBookingPurchaseCreate: vi.fn(() => ok(data)) };
    // Act
    const r = await purchaseApi(client as never).purchase('u1', { ...slot, expectedCost: '10.00', passenger }, 'fail');
    // Assert: a local failure (status 0), which the purchase sequence treats as UNCONFIRMED
    expect(r).toMatchObject({ ok: false, problem: { kind: 'client', code: 'local', status: 0, message: 'fail' } });
  });

  it('purchases with the mapped request and returns only the booking id', async () => {
    // Arrange
    const client = { vBookingPurchaseCreate: vi.fn(() => ok({ id: 'b1', status: 'Pending' })) };
    // Act
    const r = await purchaseApi(client as never).purchase('u1', { ...slot, expectedCost: '10.00', passenger }, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: { bookingId: 'b1' } });
    expect(client.vBookingPurchaseCreate).toHaveBeenCalledWith(
      'u1',
      '1',
      {
        ...slot,
        expectedCost: '10.00',
        passenger,
      },
      {},
    );
  });

  it('sends the Idempotency-Key header when given a key', async () => {
    // Arrange
    const client = { vBookingPurchaseCreate: vi.fn(() => ok({ id: 'b1' })) };
    // Act
    await purchaseApi(client as never).purchase('u1', { ...slot, expectedCost: '10.00', passenger }, 'fail', 'key-1');
    // Assert
    expect(client.vBookingPurchaseCreate).toHaveBeenCalledWith('u1', '1', expect.anything(), {
      headers: { 'Idempotency-Key': 'key-1' },
    });
  });

  it('sends the approved boost fee to the prioritize call', async () => {
    // Arrange
    const client = { vBookingPrioritizeCreate: vi.fn(() => ok({ id: 'b1' })) };
    // Act
    await purchaseApi(client as never).prioritize('u1', 'b1', 'fail', '0');
    // Assert
    expect(client.vBookingPrioritizeCreate).toHaveBeenCalledWith('b1', '1', { userId: 'u1', expectedPriorityFee: '0' });
  });

  it('prioritizes the booking for the user', async () => {
    // Arrange
    const client = { vBookingPrioritizeCreate: vi.fn(() => ok({ id: 'b1' })) };
    // Act
    const r = await purchaseApi(client as never).prioritize('u1', 'b1', 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client.vBookingPrioritizeCreate).toHaveBeenCalledWith('b1', '1', { userId: 'u1' });
  });

  it('returns a classified failure when zinc rejects', async () => {
    // Arrange
    const client = { vBookingPurchaseCreate: vi.fn(bad) };
    // Act
    const r = await purchaseApi(client as never).purchase('u1', { ...slot, expectedCost: '10.00', passenger }, 'fail');
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { kind: 'conflict', message: 'Sold out' } });
  });
});
