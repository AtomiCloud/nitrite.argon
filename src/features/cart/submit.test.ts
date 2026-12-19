import { describe, expect, it, vi } from 'vitest';
import type { Failure } from '@/lib/api/problem';
import type { PayNowPort } from '@/features/paynow/api';
import type { CartPort } from './api';
import { classifySubmit, submitCart } from './submit';

const failure = (status: number, reason?: string, kind: Failure['kind'] = 'invalid'): Failure => ({
  kind,
  code: 'booking_submission_problem',
  status,
  title: 't',
  message: 'm',
  reason,
});
const req = { userId: 'u1', method: 'card' as const, lines: [], costs: ['12'], total: '12', idempotencyKey: 'k' };

describe('classifySubmit', () => {
  it.each([
    [failure(422, 'price_changed'), 'price-changed'],
    [failure(422, 'line_problems'), 'line-problems'],
    [failure(422, 'card_required'), 'card-required'],
    [failure(422, 'paynow_profile_required'), 'profile-required'],
    [failure(502, 'paynow_unavailable', 'server'), 'paynow-unavailable'],
    [failure(502, 'something_else', 'server'), 'unconfirmed'],
    [failure(409, 'idempotency_conflict', 'conflict'), 'key-conflict'],
    [failure(404, undefined, 'notFound'), 'unavailable'],
    [failure(400, 'invalid_quote'), 'failed'],
    [failure(409, 'already_booked', 'conflict'), 'failed'],
    [failure(503, undefined, 'unavailable'), 'unconfirmed'],
    [failure(503, undefined, 'unknown'), 'unconfirmed'],
    [failure(502, undefined, 'unknown'), 'unconfirmed'],
    [failure(0, undefined, 'unknown'), 'unconfirmed'],
    [failure(400, undefined, 'unknown'), 'failed'],
    [failure(500, undefined, 'server'), 'unconfirmed'],
    [failure(0, undefined, 'client'), 'unconfirmed'],
  ])('%j is %s', (problem, kind) => {
    // Arrange: the table row is the arrangement
    // Act
    const out = classifySubmit(problem);
    // Assert
    expect(out.kind).toBe(kind);
  });
});

describe('submitCart', () => {
  it('pays the whole cart in one call and returns the bookings', async () => {
    // Arrange
    const submit = vi.fn(() =>
      Promise.resolve({
        ok: true as const,
        data: { submissionId: 's', bookingIds: ['b1', 'b2'], lineCount: 2, total: '12' },
      }),
    );
    // Act
    const out = await submitCart({ submit } as unknown as CartPort, {} as PayNowPort, req, 'fail');
    // Assert
    expect(out).toEqual({
      kind: 'ok',
      result: { submissionId: 's', bookingIds: ['b1', 'b2'], lineCount: 2, total: '12' },
    });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith('u1', [], ['12'], '12', 'k', 'fail');
  });

  it('sorts a refusal', async () => {
    // Arrange
    const submit = vi.fn(() => Promise.resolve({ ok: false as const, problem: failure(422, 'price_changed') }));
    // Act
    const out = await submitCart({ submit } as unknown as CartPort, {} as PayNowPort, req, 'fail');
    // Assert
    expect(out).toEqual({ kind: 'price-changed' });
  });
});

describe('submitCart with PayNow', () => {
  const order = {
    orderId: 'o1',
    status: 'AwaitingPayment' as const,
    bookingIds: ['b1'],
    lineCount: 1,
    total: '12.00',
    totalAmount: 12,
    currency: 'SGD',
    expiresAt: 1,
    qrCode: 'QR',
    qrPageUrl: null,
    payee: null,
  };

  it('creates ONE order (not a card submission) with the same body and the key', async () => {
    // Arrange
    const createOrder = vi.fn(() => Promise.resolve({ ok: true as const, data: order }));
    const submit = vi.fn();
    // Act
    const out = await submitCart(
      { submit } as unknown as CartPort,
      { createOrder } as unknown as PayNowPort,
      { ...req, method: 'paynow' },
      'fail',
    );
    // Assert
    expect(out).toEqual({ kind: 'order', order });
    expect(createOrder).toHaveBeenCalledWith('u1', [], ['12'], '12', 'k', 'fail');
    expect(submit).not.toHaveBeenCalled();
  });

  it('sorts a PayNow refusal', async () => {
    // Arrange
    const createOrder = vi.fn(() =>
      Promise.resolve({ ok: false as const, problem: failure(422, 'paynow_profile_required') }),
    );
    // Act
    const out = await submitCart(
      {} as CartPort,
      { createOrder } as unknown as PayNowPort,
      { ...req, method: 'paynow' },
      'fail',
    );
    // Assert
    expect(out).toEqual({ kind: 'profile-required' });
  });
});
