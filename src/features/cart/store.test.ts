import { describe, expect, it, vi } from 'vitest';
import type { CartLine } from './model';
import {
  addLine,
  cartKey,
  parseCart,
  readCart,
  removeLine,
  removePaid,
  sameBooking,
  updateLine,
  writeCart,
} from './store';

const pax = { fullName: 'TAN AH KOW', gender: 'M', passportNumber: 'K1234567A', passportExpiry: '14-08-2031' };
const line = (over: Partial<CartLine> = {}): CartLine => ({
  id: 'a',
  date: '11-03-2027',
  time: '08:30:00',
  direction: 'WToJ',
  passenger: pax,
  priority: false,
  canBoost: true,
  ...over,
});

function memory(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: vi.fn((k: string) => m.get(k) ?? null),
    setItem: vi.fn((k: string, v: string) => void m.set(k, v)),
    removeItem: vi.fn((k: string) => void m.delete(k)),
    m,
  };
}

describe('cart store', () => {
  it('round-trips a cart per user', () => {
    // Arrange
    const s = memory();
    // Act
    writeCart('u1', [line()], s);
    // Assert
    expect(readCart('u1', s)).toEqual([line()]);
    expect(readCart('u2', s)).toEqual([]);
    expect(s.m.has(cartKey('u1'))).toBe(true);
  });

  it('removes the stored value when the cart empties', () => {
    // Arrange
    const s = memory();
    writeCart('u1', [line()], s);
    // Act
    writeCart('u1', [], s);
    // Assert
    expect(s.m.size).toBe(0);
  });

  it.each([
    ['nothing stored', null],
    ['text that is not JSON', '{oops'],
    ['JSON that is not a list', '{"a":1}'],
  ])('reads %s as an empty cart', (_n, raw) => {
    // Arrange: the raw text is the arrangement
    // Act
    const lines = parseCart(raw);
    // Assert
    expect(lines).toEqual([]);
  });

  it('drops a damaged line and keeps the good ones', () => {
    // Arrange
    const raw = JSON.stringify([line(), { id: 'x' }, line({ id: 'b', passenger: { ...pax, fullName: '' } })]);
    // Act
    const lines = parseCart(raw);
    // Assert
    expect(lines.map(l => l.id)).toEqual(['a']);
  });

  it('never throws when storage is blocked', () => {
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
    // Act
    const read = readCart('u1', blocked);
    // Assert
    expect(read).toEqual([]);
    expect(writeCart('u1', [line()], blocked)).toBe(false);
    expect(readCart('u1', null)).toEqual([]);
  });

  it('says so when the browser would not keep the cart (full storage, or storage that forgets)', () => {
    // Arrange
    const forgetful = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    // Act + Assert
    expect(writeCart('u1', [line()], forgetful)).toBe(false);
    expect(writeCart('u1', [line()], full)).toBe(false);
    expect(writeCart('u1', [], forgetful)).toBe(true);
  });

  it('removes only the trips that were paid for (one added in another tab meanwhile stays)', () => {
    // Arrange
    const s = memory();
    writeCart('u1', [line(), line({ id: 'b', time: '10:45:00' })], s);
    // a third trip arrives from another tab while the payment is in flight
    writeCart('u1', [...readCart('u1', s), line({ id: 'c', time: '12:00:00' })], s);
    // Act
    removePaid('u1', [line(), line({ id: 'b', time: '10:45:00' })], s);
    // Assert
    expect(readCart('u1', s).map(l => l.id)).toEqual(['c']);
  });

  it.each([
    ['a date that is not dd-MM-yyyy', { date: '2027-03-11' }],
    ['a time that is not a clock', { time: 'soon' }],
    ['a direction zinc does not know', { direction: 'north' }],
    ['a gender that is not M or F', { passenger: { ...pax, gender: 'X' } }],
    ['a passport expiry that is not a date', { passenger: { ...pax, passportExpiry: 'later' } }],
  ])('drops a stored trip with %s', (_n, over) => {
    // Arrange
    const raw = JSON.stringify([line(over as Partial<CartLine>), line({ id: 'ok' })]);
    // Act
    const lines = parseCart(raw);
    // Assert
    expect(lines.map(l => l.id)).toEqual(['ok']);
  });

  it('adds a trip, refuses the same passenger on the same train, and refuses a full cart', () => {
    // Arrange
    const first = addLine([], line(), 2, 'a');
    if (!first.ok) throw new Error('first add');
    // Act
    const dup = addLine(first.lines, { ...line(), passenger: { ...pax, passportNumber: ' k1234567a ' } }, 2, 'b');
    const other = addLine(first.lines, line({ time: '10:45:00' }), 2, 'c');
    const full = other.ok ? addLine(other.lines, line({ time: '12:00:00' }), 2, 'd') : null;
    // Assert
    expect(dup).toEqual({ ok: false, reason: 'duplicate' });
    expect(other.ok && other.lines.map(l => l.id)).toEqual(['a', 'c']);
    expect(full).toEqual({ ok: false, reason: 'full' });
  });

  it('compares bookings by train and passport only', () => {
    // Arrange
    const a = line();
    // Act + Assert
    expect(sameBooking(a, line({ passenger: { ...pax, fullName: 'OTHER NAME' } }))).toBe(true);
    expect(sameBooking(a, line({ direction: 'JToW' }))).toBe(false);
  });

  it('removes and edits a line by id', () => {
    // Arrange
    const lines = [line(), line({ id: 'b', time: '10:45:00' })];
    // Act
    const left = removeLine(lines, 'a');
    const edited = updateLine(lines, 'b', { priority: true });
    // Assert
    expect(left.map(l => l.id)).toEqual(['b']);
    expect(edited[1].priority).toBe(true);
    expect(edited[0].priority).toBe(false);
  });
});

describe('removePaid with an edited trip', () => {
  it('keeps a trip whose passenger was edited after it was sent, even with the same id', () => {
    // Arrange
    const s = memory();
    const sent = line();
    writeCart('u1', [{ ...sent, passenger: { ...sent.passenger, fullName: 'LIM MEI LING' } }], s);
    // Act
    removePaid('u1', [sent], s);
    // Assert
    expect(readCart('u1', s).map(l => l.passenger.fullName)).toEqual(['LIM MEI LING']);
  });
});

describe('cart store: several times', () => {
  it('keeps the other times and the group switch through storage, and drops a damaged list', () => {
    // Arrange
    const s = memory();
    const multi = line({ alternativeTimes: ['09:00:00', '09:30:00'], together: false });
    // Act
    writeCart('u1', [multi], s);
    // Assert
    expect(readCart('u1', s)).toEqual([multi]);
    expect(parseCart(JSON.stringify([line({ alternativeTimes: 'x' as never })]))).toEqual([]);
    expect(parseCart(JSON.stringify([line({ alternativeTimes: [5] as never })]))).toEqual([]);
  });

  it('treats a shared time as the same booking for the same passenger', () => {
    // Arrange
    const a = line({ alternativeTimes: ['09:00:00'] });
    // Act + Assert
    expect(sameBooking(a, line({ time: '09:00:00' }))).toBe(true);
    expect(sameBooking(a, line({ time: '18:00:00' }))).toBe(false);
    expect(addLine([{ ...a, id: 'x' }], line({ time: '09:00:00' }), 5, 'y')).toEqual({
      ok: false,
      reason: 'duplicate',
    });
  });

  it('removes the fields when the last other time goes', () => {
    // Arrange
    const lines = [line({ alternativeTimes: ['09:00:00'], together: true })];
    // Act
    const [next] = updateLine(lines, 'a', { alternativeTimes: [] });
    // Assert
    expect('alternativeTimes' in next || 'together' in next).toBe(false);
  });
});

describe('cart store: a default-on party is cleaned up after payment', () => {
  it('removes party lines that were sent with together:true although they are stored without it', () => {
    // Arrange: two passengers on the same times; the group switch was never touched, so nothing is stored
    const s = memory();
    const stored = [
      line({ id: 'a', alternativeTimes: ['09:00:00'] }),
      line({ id: 'b', alternativeTimes: ['09:00:00'], passenger: { ...pax, passportNumber: 'E7654321B' } }),
    ];
    writeCart('u1', stored, s);
    // what resolveParty sent to zinc
    const sent = stored.map(l => ({ ...l, together: true }));
    // Act
    const ok = removePaid('u1', sent, s);
    // Assert
    expect(ok).toBe(true);
    expect(readCart('u1', s)).toEqual([]);
  });

  it('still keeps a party line whose times were edited after it was sent', () => {
    // Arrange
    const s = memory();
    const sent = line({ id: 'a', alternativeTimes: ['09:00:00'], together: true });
    writeCart('u1', [line({ id: 'a', alternativeTimes: ['09:30:00'] })], s);
    // Act
    removePaid('u1', [sent], s);
    // Assert
    expect(readCart('u1', s)).toHaveLength(1);
  });
});

describe('cart store: stored other times are validated', () => {
  const read = (over: Partial<CartLine>) => parseCart(JSON.stringify([line(over)]));

  it('normalises HH:mm to HH:mm:ss', () => {
    // Arrange + Act
    const [l] = read({ alternativeTimes: ['09:00', '09:30:00'] });
    // Assert
    expect(l.alternativeTimes).toEqual(['09:00:00', '09:30:00']);
  });

  it.each([
    ['an hour out of range', ['25:00:00']],
    ['a minute out of range', ['09:61:00']],
    ['a repeat', ['09:00:00', '09:00']],
    ["the trip's own time", ['08:30:00']],
    ['the own time in the short form', ['08:30']],
    ['three extra times', ['09:00:00', '09:30:00', '10:00:00']],
    ['a word', ['soon']],
  ])('drops a cart with %s', (_why, alt) => {
    // Arrange + Act + Assert
    expect(read({ alternativeTimes: alt })).toEqual([]);
  });
});
