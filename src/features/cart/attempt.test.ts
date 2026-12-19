import { describe, expect, it } from 'vitest';
import type { CartLine } from './model';
import {
  cartAttemptSlot,
  claimUnresolved,
  clearUnresolved,
  decodeConfirmed,
  encodeConfirmed,
  markUnresolved,
  readUnresolved,
} from './attempt';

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

describe('markUnresolved', () => {
  const memory = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
  };

  it('stores the attempt with its whole body, readable by any tab, and clears it', () => {
    // Arrange
    const s = memory();
    const c = { lines: [line()], costs: ['12'], total: '12' };
    // Act
    const a = markUnresolved('u1', c, s);
    // Assert
    expect(a).not.toBeNull();
    expect(readUnresolved('u1', s)?.confirmed).toEqual(c);
    clearUnresolved('u1', s);
    expect(readUnresolved('u1', s)).toBeNull();
  });

  it('says so when the browser would not keep it, so the payment is not sent', () => {
    // Arrange
    const forgetful = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
    // Act
    const a = markUnresolved('u1', { lines: [line()], costs: ['12'], total: '12' }, forgetful);
    // Assert
    expect(a).toBeNull();
  });
});

describe('clearUnresolved', () => {
  it('reports a record that storage would not let go of, instead of trusting a stale one silently', () => {
    // Arrange
    const m = new Map<string, string>();
    const stuck = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: () => undefined,
    };
    markUnresolved('u1', { lines: [line()], costs: ['12'], total: '12' }, stuck);
    // Act
    const cleared = clearUnresolved('u1', stuck);
    // Assert
    expect(cleared).toBe(false);
    expect(readUnresolved('u1', stuck)).not.toBeNull();
  });

  it('is one record per user, seen by whoever reads the same storage (another tab)', () => {
    // Arrange
    const m = new Map<string, string>();
    const shared = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
    // Act
    markUnresolved('u1', { lines: [line()], costs: ['12'], total: '12' }, shared);
    // Assert
    expect(readUnresolved('u1', shared)?.attempt.key).toBeTruthy();
    expect(readUnresolved('u2', shared)).toBeNull();
    expect(clearUnresolved('u1', shared)).toBe(true);
    expect(readUnresolved('u1', shared)).toBeNull();
  });
});

describe('clearUnresolved with unreadable storage', () => {
  it('is not trusted as cleared when the record cannot be read back', () => {
    // Arrange
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    // Act + Assert
    expect(clearUnresolved('u1', broken)).toBe(false);
    expect(clearUnresolved('u1', null)).toBe(false);
  });
});

describe('claiming the slot for a fresh attempt', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
  };
  const body = (name: string) => ({
    lines: [
      line({ passenger: { fullName: name, gender: 'M', passportNumber: 'K1234567A', passportExpiry: '14-08-2031' } }),
    ],
    costs: ['12'],
    total: '12',
  });

  it('claims an empty slot', async () => {
    // Arrange
    const s = mem();
    // Act
    const c = await claimUnresolved('u1', body('A'), s);
    // Assert
    expect(c.kind).toBe('claimed');
    expect(readUnresolved('u1', s)?.attempt.key).toBe(c.kind === 'claimed' ? c.attempt.key : '');
  });

  it('never overwrites an attempt that is already there, whoever started it', async () => {
    // Arrange: tab A's attempt, answer lost
    const s = mem();
    const first = await claimUnresolved('u1', body('A'), s);
    // Act: tab B, same passenger and trip, tries a FRESH attempt
    const second = await claimUnresolved('u1', body('A'), s);
    // Assert
    expect(second.kind).toBe('occupied');
    expect(readUnresolved('u1', s)?.attempt.key).toBe(first.kind === 'claimed' ? first.attempt.key : '');
  });

  it('treats a damaged record as occupied, not as empty', async () => {
    // Arrange
    const s = mem();
    s.setItem('purchase-attempt:cart:u1', '{not json');
    // Act + Assert
    expect((await claimUnresolved('u1', body('A'), s)).kind).toBe('occupied');
    expect(s.getItem('purchase-attempt:cart:u1')).toBe('{not json');
  });

  it('claims again once the record was cleared', async () => {
    // Arrange
    const s = mem();
    const first = await claimUnresolved('u1', body('A'), s);
    clearUnresolved('u1', s, first.kind === 'claimed' ? first.attempt.key : undefined);
    // Act + Assert
    expect((await claimUnresolved('u1', body('B'), s)).kind).toBe('claimed');
  });
});
