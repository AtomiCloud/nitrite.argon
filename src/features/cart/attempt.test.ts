import { describe, expect, it } from 'vitest';
import type { CartLine } from './model';
import { cartAttemptHash, decodeConfirmed, encodeConfirmed } from './attempt';

const line = (over: Partial<CartLine> = {}): CartLine => ({
  id: 'a',
  date: '11-03-2027',
  time: '08:30:00',
  direction: 'WToJ',
  passenger: { fullName: 'TAN', gender: 'M', passportNumber: 'K1234567A', passportExpiry: '14-08-2031' },
  priority: false,
  canBoost: false,
  ...over,
});

describe('cartAttemptHash', () => {
  it('is stable for the same cart and does not contain the passport', () => {
    // Arrange
    const lines = [line()];
    // Act
    const a = cartAttemptHash('u1', lines, 'card');
    const b = cartAttemptHash('u1', [line({ id: 'zzz' })], 'card');
    // Assert
    expect(a).toBe(b);
    expect(a).toMatch(/^cart-[0-9a-f]{8}$/);
    expect(a).not.toContain('K1234567A');
  });

  it.each([
    ['another trip', [line(), line({ time: '10:45:00' })], 'card'],
    ['a boost', [line({ priority: true })], 'card'],
    ['another passport', [line({ passenger: { ...line().passenger, passportNumber: 'E7654321B' } })], 'card'],
    ['another method', [line()], 'paynow'],
  ])('differs for %s (it is a different attempt)', (_n, lines, method) => {
    // Arrange
    const base = cartAttemptHash('u1', [line()], 'card');
    // Act
    const other = cartAttemptHash('u1', lines, method);
    // Assert
    expect(other).not.toBe(base);
  });
});

describe('confirmed quote', () => {
  it('round-trips, and a damaged value is nothing', () => {
    // Arrange
    const c = { total: '27', costs: ['15', '12'] };
    // Act + Assert
    expect(decodeConfirmed(encodeConfirmed(c))).toEqual(c);
    expect(decodeConfirmed(undefined)).toBeNull();
    expect(decodeConfirmed('{bad')).toBeNull();
    expect(decodeConfirmed('{"total":1,"costs":[]}')).toBeNull();
  });
});
