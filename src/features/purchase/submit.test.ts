import { describe, expect, it, vi } from 'vitest';
import type { HttpResponse } from '@/lib/api/core/http-client';
import { canAfford, submitPurchase, type PurchaseApi, type PurchaseRequest } from './submit';

const ok = <T>(data: T) =>
  Promise.resolve({ ok: true, data, error: null, status: 200 } as unknown as HttpResponse<T, unknown>);
const fail = (status: number, detail: string) =>
  Promise.reject({
    ok: false,
    data: null,
    status,
    statusText: 'x',
    error: {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/purchase_failed',
      title: 'Bad',
      status,
      detail,
    },
  });

const quote = (q: string, final = 12) => ({ baseCost: final, subtotal: final, final, quote: q });

const req: PurchaseRequest = {
  userId: 'u1',
  date: '11-03-2027',
  time: '08:30:00',
  direction: 'WToJ',
  passenger: { fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: new Date(2030, 0, 5) },
  confirmedQuote: '12.00',
  savePassenger: false,
  priority: false,
};
const msgs = { purchaseError: 'pe', createPassengerError: 'ce', priorityError: 'pr' };

function api(over: Partial<Record<keyof PurchaseApi, ReturnType<typeof vi.fn>>> = {}) {
  return {
    vCostSummaryDetail: vi.fn(() => ok(quote('12.00'))),
    vPassengerCreate: vi.fn(() => ok({ id: 'p1' })),
    vBookingPurchaseCreate: vi.fn(() => ok({ id: 'b1' })),
    vBookingPrioritizeCreate: vi.fn(() => ok({ id: 'b1' })),
    ...over,
  };
}

describe('submitPurchase', () => {
  it('purchases with the confirmed quote and zinc date format', async () => {
    const a = api();
    const r = await submitPurchase(a as unknown as PurchaseApi, req, msgs);
    expect(r).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'none' });
    expect(a.vPassengerCreate).not.toHaveBeenCalled();
    expect(a.vBookingPurchaseCreate).toHaveBeenCalledWith('u1', '1', {
      date: '11-03-2027',
      time: '08:30:00',
      direction: 'WToJ',
      expectedCost: '12.00',
      passenger: { fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: '05-01-2030' },
    });
  });

  it('stops before any write when the price moved', async () => {
    const a = api({ vCostSummaryDetail: vi.fn(() => ok(quote('13.50', 13.5))) });
    const r = await submitPurchase(a as unknown as PurchaseApi, req, msgs);
    expect(r.kind).toBe('price-changed');
    expect(a.vPassengerCreate).not.toHaveBeenCalled();
    expect(a.vBookingPurchaseCreate).not.toHaveBeenCalled();
  });

  it('reports a failed quote read without buying', async () => {
    const a = api({ vCostSummaryDetail: vi.fn(() => fail(503, 'down')) });
    const r = await submitPurchase(a as unknown as PurchaseApi, req, msgs);
    expect(r.kind).toBe('quote-failed');
    expect(a.vBookingPurchaseCreate).not.toHaveBeenCalled();
  });

  it('saves the passenger first when asked, and aborts if that fails', async () => {
    const a = api({ vPassengerCreate: vi.fn(() => fail(400, 'dup')) });
    const r = await submitPurchase(a as unknown as PurchaseApi, { ...req, savePassenger: true }, msgs);
    expect(r.kind).toBe('passenger-failed');
    expect(a.vBookingPurchaseCreate).not.toHaveBeenCalled();
  });

  it('surfaces zinc purchase errors', async () => {
    const a = api({ vBookingPurchaseCreate: vi.fn(() => fail(400, 'Insufficient balance')) });
    const r = await submitPurchase(a as unknown as PurchaseApi, req, msgs);
    expect(r).toMatchObject({ kind: 'purchase-failed', problem: { message: 'Insufficient balance', kind: 'invalid' } });
  });

  it('prioritizes after purchase and keeps the booking if that fails', async () => {
    const good = api();
    expect(await submitPurchase(good as unknown as PurchaseApi, { ...req, priority: true }, msgs)).toEqual({
      kind: 'ok',
      bookingId: 'b1',
      priority: 'ok',
    });
    expect(good.vBookingPrioritizeCreate).toHaveBeenCalledWith('b1', '1', { userId: 'u1' });

    const bad = api({ vBookingPrioritizeCreate: vi.fn(() => fail(409, 'full')) });
    expect(await submitPurchase(bad as unknown as PurchaseApi, { ...req, priority: true }, msgs)).toEqual({
      kind: 'ok',
      bookingId: 'b1',
      priority: 'failed',
    });
  });
});

describe('canAfford', () => {
  it('includes the priority fee in the balance gate', () => {
    expect(canAfford(12, 12, 0)).toBe(true);
    expect(canAfford(12, 12, 1)).toBe(false);
    expect(canAfford(11.99, 12, 0)).toBe(false);
  });
});
