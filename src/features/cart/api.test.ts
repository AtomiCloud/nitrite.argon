import { describe, expect, it, vi } from 'vitest';
import { cartApi } from './api';
import type { CartLine } from './model';

const ok = (data: unknown) => Promise.resolve({ ok: true, data, status: 200 });
const bad = (status: number, code: string) =>
  Promise.reject({
    ok: false,
    data: null,
    status,
    statusText: 'x',
    error: {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/booking_submission_problem',
      title: 'Separate bookings could not be submitted',
      status,
      detail: 'nope',
      code,
    },
  });

const line: CartLine = {
  id: 'a',
  date: '11-03-2027',
  time: '08:30:00',
  direction: 'WToJ',
  passenger: { fullName: 'TAN', gender: 'M', passportNumber: 'K1', passportExpiry: '14-08-2031' },
  priority: false,
  canBoost: false,
};

describe('cartApi', () => {
  it('posts the lines to quote-lines and maps the quote', async () => {
    // Arrange
    const request = vi.fn(() =>
      ok({ lines: [{ index: 0, price: { final: 12 }, priorityFee: 0, cost: '12' }], total: '12' }),
    );
    // Act
    const r = await cartApi({ request } as never).quote('u 1', [line], 'fail');
    // Assert
    expect(r).toMatchObject({ ok: true, data: { total: '12', totalAmount: 12 } });
    const call = (
      request.mock.calls[0] as unknown as [{ path: string; method: string; body: { lines: unknown[] } }]
    )[0];
    expect(call.path).toBe('/api/v1/Booking/u%201/quote-lines');
    expect(call.method).toBe('POST');
    expect(call.body.lines).toHaveLength(1);
  });

  it('submits with the Idempotency-Key and the confirmed costs', async () => {
    // Arrange
    const request = vi.fn(() => ok({ submissionId: 's1', bookingIds: ['b1'], lineCount: 1, total: '12' }));
    // Act
    const r = await cartApi({ request } as never).submit('u1', [line], ['12'], '12', 'key-1', 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: { submissionId: 's1', bookingIds: ['b1'], lineCount: 1, total: '12' } });
    const call = (
      request.mock.calls[0] as unknown as [{ path: string; headers: Record<string, string>; body: unknown }]
    )[0];
    expect(call.path).toBe('/api/v1/Booking/u1/submit-lines');
    expect(call.headers).toEqual({ 'Idempotency-Key': 'key-1' });
    expect(call.body).toMatchObject({ expectedTotal: '12', lines: [{ expectedCost: '12' }] });
  });

  it('a 200 that is not a submission is an unknown outcome (a local failure), never a success', async () => {
    // Arrange
    const request = vi.fn(() => ok({}));
    // Act
    const r = await cartApi({ request } as never).submit('u1', [line], ['12'], '12', 'k', 'fail');
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { code: 'local', status: 0 } });
  });

  it('keeps zinc’s stable reason on a refusal', async () => {
    // Arrange
    const request = vi.fn(() => bad(422, 'price_changed'));
    // Act
    const r = await cartApi({ request } as never).submit('u1', [line], ['12'], '12', 'k', 'fail');
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { status: 422, reason: 'price_changed' } });
  });
});
