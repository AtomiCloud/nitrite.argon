import { describe, expect, it, vi } from 'vitest';
import type { PurchasePort } from './api';
import type { CostSummary } from './model';
import { canAfford, isAmbiguous, submitPurchase, type PurchaseRequest } from './submit';
import type { Failure } from '@/lib/api/problem';

const ok = <T>(data: T) => Promise.resolve({ ok: true as const, data });
const fail = (kind: 'invalid' | 'unavailable', message: string) =>
  Promise.resolve({
    ok: false as const,
    problem: { kind, code: 'x', status: kind === 'invalid' ? 400 : 503, title: 'Bad', message },
  });

const quote = (q: string, final = 12): CostSummary => ({
  baseCost: final,
  policyLines: [],
  subtotal: final,
  discounts: [],
  final,
  quote: q,
});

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

function port(over: Partial<{ [K in keyof PurchasePort]: ReturnType<typeof vi.fn> }> = {}) {
  return {
    quote: vi.fn(() => ok(quote('12.00'))),
    savePassenger: vi.fn(() => ok(null)),
    purchase: vi.fn(() => ok({ bookingId: 'b1' })),
    prioritize: vi.fn(() => ok(null)),
    ...over,
  } as unknown as PurchasePort & { [K in keyof PurchasePort]: ReturnType<typeof vi.fn> };
}

describe('submitPurchase', () => {
  it('purchases with the confirmed quote and zinc date format', async () => {
    // Arrange
    const p = port();
    // Act
    const r = await submitPurchase(p, req, msgs);
    // Assert
    expect(r).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'none' });
    expect(p.savePassenger).not.toHaveBeenCalled();
    expect(p.quote).toHaveBeenCalledWith({ date: '11-03-2027', time: '08:30:00', direction: 'WToJ' }, 'pe');
    expect(p.purchase).toHaveBeenCalledWith(
      'u1',
      {
        date: '11-03-2027',
        time: '08:30:00',
        direction: 'WToJ',
        expectedCost: '12.00',
        passenger: { fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: '05-01-2030' },
      },
      'pe',
      undefined,
    );
  });

  it('stops before any write when the price moved', async () => {
    // Arrange
    const p = port({ quote: vi.fn(() => ok(quote('13.50', 13.5))) });
    // Act
    const r = await submitPurchase(p, req, msgs);
    // Assert
    expect(r.kind).toBe('price-changed');
    expect(p.savePassenger).not.toHaveBeenCalled();
    expect(p.purchase).not.toHaveBeenCalled();
  });

  it('reports a failed quote read without buying', async () => {
    // Arrange
    const p = port({ quote: vi.fn(() => fail('unavailable', 'down')) });
    // Act
    const r = await submitPurchase(p, req, msgs);
    // Assert
    expect(r.kind).toBe('quote-failed');
    expect(p.purchase).not.toHaveBeenCalled();
  });

  it('saves the passenger first when asked, and aborts if that fails', async () => {
    // Arrange
    const p = port({ savePassenger: vi.fn(() => fail('invalid', 'dup')) });
    // Act
    const r = await submitPurchase(p, { ...req, savePassenger: true }, msgs);
    // Assert
    expect(r.kind).toBe('passenger-failed');
    expect(p.savePassenger).toHaveBeenCalledWith(
      'u1',
      { fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: '05-01-2030' },
      'ce',
    );
    expect(p.purchase).not.toHaveBeenCalled();
  });

  it('surfaces zinc purchase errors', async () => {
    // Arrange
    const p = port({ purchase: vi.fn(() => fail('invalid', 'Insufficient balance')) });
    // Act
    const r = await submitPurchase(p, req, msgs);
    // Assert
    expect(r).toMatchObject({ kind: 'purchase-failed', problem: { message: 'Insufficient balance', kind: 'invalid' } });
  });

  it.each([
    ['the connection dropped (local, no status)', { kind: 'client', code: 'local', status: 0 }],
    ['the proxy could not reach zinc (502)', { kind: 'unavailable', code: 'upstream_unreachable', status: 502 }],
    ['zinc timed out (504)', { kind: 'unavailable', code: 'unknown', status: 504 }],
    ['zinc answered 500', { kind: 'server', code: 'unknown', status: 500 }],
  ] as const)('does not call a purchase failed when %s: the booking may exist', async (_name, f) => {
    // Arrange
    const problem: Failure = { ...f, title: 'x', message: 'lost' };
    const p = port({ purchase: vi.fn(() => Promise.resolve({ ok: false as const, problem })) });
    // Act
    const r = await submitPurchase(p, req, msgs);
    // Assert
    expect(r).toMatchObject({ kind: 'purchase-unconfirmed', problem: { message: 'lost' } });
    expect(isAmbiguous(problem)).toBe(true);
  });

  it.each([
    ['invalid', 400],
    ['invalid', 422],
    ['conflict', 409],
    ['forbidden', 403],
    ['unauthenticated', 401],
  ] as const)('a definite %s (%i) from zinc means nothing was created', (kind, status) => {
    // Arrange
    const problem: Failure = { kind, code: 'x', status, title: 't', message: 'm' };
    // Act
    const ambiguous = isAmbiguous(problem);
    // Assert
    expect(ambiguous).toBe(false);
  });

  it('prioritizes after purchase and keeps the booking if that fails', async () => {
    // Arrange
    const good = port();
    // Act
    const prioritized = await submitPurchase(good, { ...req, priority: true }, msgs);
    // Assert
    expect(prioritized).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'ok' });
    expect(good.prioritize).toHaveBeenCalledWith('u1', 'b1', 'pr', undefined);

    // Arrange
    const bad = port({ prioritize: vi.fn(() => fail('invalid', 'full')) });
    // Act
    const kept = await submitPurchase(bad, { ...req, priority: true }, msgs);
    // Assert
    expect(kept).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'failed' });
  });
});

describe('submitPurchase with a card', () => {
  it('asks zinc for a card booking and skips nothing else', async () => {
    // Arrange
    const p = port();
    // Act
    const r = await submitPurchase(p, { ...req, paymentMethod: 'card' }, msgs);
    // Assert
    expect(r).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'none' });
    expect(p.quote).toHaveBeenCalledTimes(1);
    expect(p.purchase).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ paymentMethod: 'card', expectedCost: '12.00' }),
      'pe',
      undefined,
    );
  });

  it('does not name a method for the wallet (zinc default)', async () => {
    // Arrange
    const p = port();
    // Act
    await submitPurchase(p, { ...req, paymentMethod: 'wallet' }, msgs);
    // Assert
    expect(p.purchase.mock.calls[0]?.[1]).not.toHaveProperty('paymentMethod');
  });

  it('still stops before the card booking when the price moved', async () => {
    // Arrange
    const p = port({ quote: vi.fn(() => ok(quote('13.50', 13.5))) });
    // Act
    const r = await submitPurchase(p, { ...req, paymentMethod: 'card' }, msgs);
    // Assert
    expect(r.kind).toBe('price-changed');
    expect(p.purchase).not.toHaveBeenCalled();
  });
});

describe('canAfford', () => {
  it('includes the priority fee in the balance gate', () => {
    // Arrange: inputs are inline
    // Act
    const exactBalance = canAfford(12, 12, 0);
    const exactBalanceWithPriorityFee = canAfford(12, 12, 1);
    const oneCentShort = canAfford(11.99, 12, 0);
    // Assert
    expect(exactBalance).toBe(true);
    expect(exactBalanceWithPriorityFee).toBe(false);
    expect(oneCentShort).toBe(false);
  });
});

describe('submitPurchase with an Idempotency-Key', () => {
  const keyed: PurchaseRequest = { ...req, idempotencyKey: 'key-1', paymentMethod: 'card' };
  const conflict = Promise.resolve({
    ok: false as const,
    problem: {
      kind: 'conflict',
      code: 'booking_submission_problem',
      status: 409,
      reason: 'idempotency_conflict',
      title: 'Conflict',
      message: 'used',
    },
  });

  it('sends the key with the purchase', async () => {
    // Arrange
    const p = port();
    // Act
    await submitPurchase(p, keyed, msgs);
    // Assert
    expect(p.purchase).toHaveBeenCalledWith('u1', expect.anything(), 'pe', 'key-1');
  });

  it('a replay re-sends with the stored key and quote, without a new quote, a price check or a passenger save', async () => {
    // Arrange: the price moved since, and the customer asked to save the passenger on the first try
    const p = port({ quote: vi.fn(() => ok(quote('99.00', 99))) });
    // Act
    const r = await submitPurchase(p, { ...keyed, replay: true, savePassenger: true }, msgs);
    // Assert: zinc answers a replay before it checks the price, so the old quote is the right one to send
    expect(r).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'none' });
    expect(p.quote).not.toHaveBeenCalled();
    expect(p.savePassenger).not.toHaveBeenCalled();
    expect(p.purchase).toHaveBeenCalledWith('u1', expect.objectContaining({ expectedCost: '12.00' }), 'pe', 'key-1');
  });

  it('a lost answer on a replay stays unconfirmed, and can be replayed again', async () => {
    // Arrange
    const p = port({ purchase: vi.fn(() => fail('unavailable', 'down')) });
    // Act
    const r = await submitPurchase(p, { ...keyed, replay: true }, msgs);
    // Assert
    expect(r).toMatchObject({ kind: 'purchase-unconfirmed' });
  });

  it('zinc 409 for the key is a key conflict: never a blind retry, never a generic failure', async () => {
    // Arrange
    const p = port({ purchase: vi.fn(() => conflict) });
    // Act
    const r = await submitPurchase(p, { ...keyed, replay: true }, msgs);
    // Assert
    expect(r).toMatchObject({ kind: 'key-conflict' });
  });

  it('zinc 409 already_booked shares the problem type but is a definite failure, never a key conflict', async () => {
    // Arrange
    const already = Promise.resolve({
      ok: false as const,
      problem: {
        kind: 'conflict',
        code: 'booking_submission_problem',
        status: 409,
        reason: 'already_booked',
        title: 'Conflict',
        message: 'already booked',
      },
    });
    const p = port({ purchase: vi.fn(() => already) });
    // Act
    const fresh = await submitPurchase(p, keyed, msgs);
    const replay = await submitPurchase(p, { ...keyed, replay: true }, msgs);
    // Assert
    expect(fresh).toMatchObject({ kind: 'purchase-failed' });
    expect(replay).toMatchObject({ kind: 'purchase-failed' });
  });

  it('a price change (409 booking_price_changed) is a definite failure, not a key conflict', async () => {
    // Arrange
    const changed = Promise.resolve({
      ok: false as const,
      problem: { kind: 'conflict', code: 'booking_price_changed', status: 409, title: 'Changed', message: 'x' },
    });
    const p = port({ purchase: vi.fn(() => changed) });
    // Act
    const r = await submitPurchase(p, keyed, msgs);
    // Assert
    expect(r).toMatchObject({ kind: 'purchase-failed' });
  });
});

describe('submitPurchase with a boost', () => {
  const boosted: PurchaseRequest = { ...req, priority: true, paymentMethod: 'card' };

  it.each([
    [0, '0'],
    [3, '3'],
    [2.5, '2.5'],
    [2.1, '2.1'],
  ])('sends the approved fee %s as zinc canonical %s', async (fee, canonical) => {
    // Arrange
    const p = port();
    // Act
    await submitPurchase(p, { ...boosted, priorityFee: fee }, msgs);
    // Assert
    expect(p.prioritize).toHaveBeenCalledWith('u1', 'b1', 'pr', canonical);
  });

  it('keeps the booking and says so when the boost fee changed (booking_price_changed)', async () => {
    // Arrange
    const changed = Promise.resolve({
      ok: false as const,
      problem: { kind: 'conflict', code: 'booking_price_changed', status: 409, title: 'Changed', message: 'x' },
    });
    const p = port({ prioritize: vi.fn(() => changed) });
    // Act
    const r = await submitPurchase(p, { ...boosted, priorityFee: 0 }, msgs);
    // Assert
    expect(r).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'price-changed' });
  });

  it('sends no expected fee when none was approved (old behaviour)', async () => {
    // Arrange
    const p = port();
    // Act
    await submitPurchase(p, boosted, msgs);
    // Assert
    expect(p.prioritize).toHaveBeenCalledWith('u1', 'b1', 'pr', undefined);
  });
});
