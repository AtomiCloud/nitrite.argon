import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CartLine } from './model';
import { cartAttemptSlot, decodeConfirmed, encodeConfirmed, readUnresolved } from './attempt';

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

describe('cart attempt slot', () => {
  it('is one slot per user, so editing the cart cannot start a second attempt', () => {
    // Arrange + Act + Assert
    expect(cartAttemptSlot('u1')).toBe('cart:u1');
    expect(cartAttemptSlot('u2')).not.toBe(cartAttemptSlot('u1'));
  });
});

describe('confirmed cart', () => {
  it('round-trips the whole request body, so a re-send carries exactly what was sent', () => {
    // Arrange
    const c = { lines: [line(), line({ id: 'b', time: '10:45:00' })], costs: ['15', '12'], total: '27' };
    // Act
    const back = decodeConfirmed(encodeConfirmed(c));
    // Assert
    expect(back).toEqual(c);
  });

  it.each([
    ['nothing', undefined],
    ['text that is not JSON', '{bad'],
    ['a total that is not text', '{"total":1,"costs":[],"lines":[]}'],
    ['costs that do not match the lines', JSON.stringify({ total: '1', costs: [], lines: [line()] })],
    ['a damaged line', JSON.stringify({ total: '1', costs: ['1'], lines: [{ id: 'x' }] })],
    ['no lines', JSON.stringify({ total: '0', costs: [], lines: [] })],
  ])('reads %s as nothing (the customer then has to look and start over)', (_n, raw) => {
    // Arrange: the raw text is the arrangement
    // Act
    const c = decodeConfirmed(raw);
    // Assert
    expect(c).toBeNull();
  });
});

describe('readUnresolved', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('finds the stored attempt of this user and its body', () => {
    // Arrange
    const c = { lines: [line()], costs: ['12'], total: '12' };
    const store = new Map<string, string>([
      ['purchase-attempt:cart:u1', JSON.stringify({ key: 'k1', at: 1, quote: encodeConfirmed(c) })],
    ]);
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    // Act
    const mine = readUnresolved('u1');
    const other = readUnresolved('u2');
    // Assert
    expect(mine?.attempt.key).toBe('k1');
    expect(mine?.confirmed).toEqual(c);
    expect(other).toBeNull();
  });
});
