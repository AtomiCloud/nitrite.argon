import { describe, expect, it } from 'vitest';
import { attemptHash, clearPending, markPending, readPending, type PurchaseAttemptBody } from './attempt';

class MemoryStore {
  private m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}

const body: PurchaseAttemptBody = {
  userId: 'u1',
  date: '11-03-2027',
  time: '08:30:00',
  direction: 'WToJ',
  passportNumber: 'k1234567',
  method: 'card',
};

describe('attemptHash', () => {
  it('is stable and ignores passport case and padding', () => {
    // Arrange
    const same = { ...body, passportNumber: ' K1234567 ' };
    // Act / Assert
    expect(attemptHash(same)).toBe(attemptHash(body));
    expect(attemptHash(body)).toMatch(/^[0-9a-f]{8}$/);
  });

  it('ignores the boost: it is not part of the purchase, so toggling it cannot mint a new attempt', () => {
    // Arrange / Act / Assert
    expect(attemptHash({ ...body, priority: true } as never)).toBe(attemptHash(body));
    expect(attemptHash({ ...body, priority: false } as never)).toBe(attemptHash(body));
  });

  it.each([
    ['another passenger', { passportNumber: 'Z9' }],
    ['another trip time', { time: '09:30:00' }],
    ['another date', { date: '12-03-2027' }],
    ['another direction', { direction: 'JToW' }],
    ['another account', { userId: 'u2' }],
    ['another way to pay', { method: 'wallet' }],
  ])('differs for %s, so that booking stays possible', (_n, change) => {
    // Arrange / Act
    const other = attemptHash({ ...body, ...change });
    // Assert
    expect(other).not.toBe(attemptHash(body));
  });

  it('never contains the passport number', () => {
    // Arrange / Act
    const h = attemptHash(body);
    // Assert
    expect(h).not.toContain('1234567');
  });
});

describe('pending attempts', () => {
  it('survive a reload: written before the request, read back, cleared once the outcome is known', () => {
    // Arrange
    const s = new MemoryStore();
    const hash = attemptHash(body);
    // Act
    const marked = markPending(hash, s, 1000);
    // Assert
    expect(readPending(hash, s)).toEqual({ key: marked.key, at: 1000 });
    expect(marked.key).toMatch(/^[0-9a-f-]{36}$/);
    clearPending(hash, s);
    expect(readPending(hash, s)).toBeNull();
  });

  it('keep the confirmed quote with the key, so a re-send is the same body', () => {
    // Arrange
    const s2 = new MemoryStore();
    const hash = attemptHash(body);
    // Act
    const marked = markPending(hash, s2, 5, '10.80');
    // Assert
    expect(marked.quote).toBe('10.80');
    expect(readPending(hash, s2)).toEqual({ key: marked.key, at: 5, quote: '10.80' });
  });

  it('are per attempt: another passenger is not blocked', () => {
    // Arrange
    const s = new MemoryStore();
    markPending(attemptHash(body), s);
    // Act
    const other = readPending(attemptHash({ ...body, passportNumber: 'Z9' }), s);
    // Assert
    expect(other).toBeNull();
  });

  it('ignore a corrupt record and a missing storage', () => {
    // Arrange
    const s = new MemoryStore();
    s.setItem('purchase-attempt:abc', '{not json');
    // Act / Assert
    expect(readPending('abc', s)).toBeNull();
    expect(readPending('abc', null)).toBeNull();
    expect(() => markPending('abc', null)).not.toThrow();
    expect(() => clearPending('abc', null)).not.toThrow();
  });
});
