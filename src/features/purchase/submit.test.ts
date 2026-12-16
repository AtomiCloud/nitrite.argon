import { describe, expect, it, vi } from 'vitest';
import type { PurchasePort } from './api';
import type { CostSummary } from './model';
import { canAfford, submitPurchase, type PurchaseRequest } from './submit';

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

  it('prioritizes after purchase and keeps the booking if that fails', async () => {
    // Arrange
    const good = port();
    // Act
    const prioritized = await submitPurchase(good, { ...req, priority: true }, msgs);
    // Assert
    expect(prioritized).toEqual({ kind: 'ok', bookingId: 'b1', priority: 'ok' });
    expect(good.prioritize).toHaveBeenCalledWith('u1', 'b1', 'pr');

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
