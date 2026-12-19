import { describe, expect, it } from 'vitest';
import type { CartLine } from '@/features/cart/model';
import { readCart, writeCart } from '@/features/cart/store';
import { holdLines, readHeld, settleHeld } from './held';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};
const line = (over: Partial<CartLine> = {}): CartLine => ({
  id: 'a',
  date: '24-12-2026',
  time: '08:30:00',
  direction: 'JToW',
  passenger: { fullName: 'TAN', gender: 'M', passportNumber: 'K1234567A', passportExpiry: '01-01-2030' },
  priority: false,
  canBoost: false,
  ...over,
});

describe('held PayNow trips', () => {
  it('keeps the trips of an order, per user and order', () => {
    // Arrange
    const s = memory();
    // Act
    holdLines('u1', 'o1', [line()], s);
    // Assert
    expect(readHeld('u1', 'o1', s).map(l => l.id)).toEqual(['a']);
    expect(readHeld('u1', 'o2', s)).toEqual([]);
    expect(readHeld('u2', 'o1', s)).toEqual([]);
  });

  it('removes only the paid trips from the cart once the order is paid, and forgets the note', () => {
    // Arrange
    const s = memory();
    writeCart('u1', [line(), line({ id: 'later', time: '10:45:00' })], s);
    holdLines('u1', 'o1', [line()], s);
    // Act
    settleHeld('u1', 'o1', s);
    // Assert
    expect(readCart('u1', s).map(l => l.id)).toEqual(['later']);
    expect(readHeld('u1', 'o1', s)).toEqual([]);
  });

  it('does nothing for an order it never held (a one-trip checkout outside the cart)', () => {
    // Arrange
    const s = memory();
    writeCart('u1', [line()], s);
    // Act
    settleHeld('u1', 'o9', s);
    // Assert
    expect(readCart('u1', s)).toHaveLength(1);
  });

  it('copes with storage that is blocked', () => {
    // Arrange
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    // Act + Assert
    expect(() => holdLines('u1', 'o1', [line()], blocked)).not.toThrow();
    expect(readHeld('u1', 'o1', blocked)).toEqual([]);
    expect(() => settleHeld('u1', 'o1', blocked)).not.toThrow();
  });
});
