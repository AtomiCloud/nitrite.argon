import { describe, expect, it, vi } from 'vitest';
import type { CartLine } from '@/features/cart/model';
import { payNowApi } from './api';

const line: CartLine = {
  id: 'a',
  date: '24-12-2026',
  time: '08:30:00',
  direction: 'JToW',
  passenger: { fullName: 'TAN', gender: 'M', passportNumber: 'K1234567A', passportExpiry: '01-01-2030' },
  priority: false,
  canBoost: false,
};

const ok = (data: unknown) => ({ ok: true, status: 200, data, headers: new Headers() });
const bad = (status: number) =>
  Promise.reject({
    ok: false,
    data: null,
    status,
    statusText: 'x',
    error: {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found',
      title: 'Not found',
      status,
      detail: 'nope',
    },
  });

function client(response: Promise<unknown>) {
  const request = vi.fn(() => response);
  return { request } as unknown as Parameters<typeof payNowApi>[0] & { request: typeof request };
}

describe('payNowApi', () => {
  it('creates an order with the idempotency key and the submit-lines body', async () => {
    // Arrange
    const c = client(Promise.resolve(ok({ orderId: 'o1', status: 'AwaitingPayment', total: '12.00', qrCode: 'Q' })));
    // Act
    const r = await payNowApi(c).createOrder('u1', [line], ['12'], '12', 'key-1', 'fail');
    // Assert
    expect(r.ok && r.data.orderId).toBe('o1');
    const call = (c.request as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Record<string, unknown>;
    expect(call).toMatchObject({
      path: '/api/v1/Booking/u1/paynow-orders',
      method: 'POST',
      headers: { 'Idempotency-Key': 'key-1' },
      body: {
        expectedTotal: '12',
        lines: [{ date: '24-12-2026', time: '08:30:00', direction: 'JToW', expectedCost: '12', priority: false }],
      },
    });
  });

  it('treats a 200 that is not an order as an unknown outcome', async () => {
    // Arrange
    const c = client(Promise.resolve(ok({ nothing: true })));
    // Act
    const r = await payNowApi(c).createOrder('u1', [line], ['12'], '12', 'k', 'fail');
    // Assert
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problem.status).toBe(0);
  });

  it('reads and cancels an order by id', async () => {
    // Arrange
    const c = client(Promise.resolve(ok({ orderId: 'o 1', status: 'Cancelled' })));
    // Act
    const got = await payNowApi(c).getOrder('u1', 'o 1', 'fail');
    const cancelled = await payNowApi(c).cancelOrder('u1', 'o 1', 'fail');
    // Assert
    expect(got.ok && got.data.status).toBe('Cancelled');
    expect(cancelled.ok).toBe(true);
    const paths = (c.request as ReturnType<typeof vi.fn>).mock.calls.map(x => (x[0] as { path: string }).path);
    expect(paths).toEqual(['/api/v1/Booking/u1/paynow-orders/o%201', '/api/v1/Booking/u1/paynow-orders/o%201/cancel']);
  });

  it('reads "no profile yet" (404) as null, not as a failure', async () => {
    // Arrange
    const c = client(bad(404));
    // Act
    const r = await payNowApi(c).getProfile('u1', 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
  });

  it('saves the profile and returns what zinc stored', async () => {
    // Arrange
    const c = client(Promise.resolve(ok({ legalName: 'Tan Wei Ming', phone: '+6591234567', masked: false })));
    // Act
    const r = await payNowApi(c).saveProfile('u1', { legalName: 'Tan Wei Ming', phone: '+6591234567' }, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: { legalName: 'Tan Wei Ming', phone: '+6591234567' } });
    expect((c.request as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toMatchObject({
      path: '/api/v1/User/u1/paynow',
      method: 'PUT',
      body: { legalName: 'Tan Wei Ming', phone: '+6591234567' },
    });
  });
});
