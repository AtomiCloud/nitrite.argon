import { describe, expect, it } from 'vitest';
import type { CartLine } from '@/features/cart/model';
import { readCart, writeCart } from '@/features/cart/store';
import { discardHeld, heldOrders, holdLines, readHeld, settleHeld } from './held';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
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

  it('lists the orders still waiting, per user, and forgets one once it ended without a payment', () => {
    // Arrange
    const s = memory();
    holdLines('u1', 'o1', [line()], s);
    holdLines('u1', 'o2', [line({ id: 'b' })], s);
    holdLines('u2', 'o3', [line()], s);
    // Act
    discardHeld('u1', 'o1', s);
    // Assert
    expect(heldOrders('u1', s)).toEqual(['o2']);
    expect(heldOrders('u2', s)).toEqual(['o3']);
    // the trips themselves are not touched by an order that ended unpaid
    expect(readHeld('u1', 'o2', s)).toHaveLength(1);
  });

  it('keeps the note when the cart cleanup failed, so it is retried', () => {
    // Arrange
    const s = memory();
    writeCart('u1', [line()], s);
    holdLines('u1', 'o1', [line()], s);
    const stuck = {
      ...s,
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    // Act
    const ok = settleHeld('u1', 'o1', stuck);
    // Assert
    expect(ok).toBe(false);
    expect(readHeld('u1', 'o1', s)).toHaveLength(1);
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
