import { describe, expect, it } from 'vitest';
import { shortenId } from './ids';

describe('shortenId', () => {
  it('leaves short ids alone', () => {
    expect(shortenId('abc')).toBe('abc');
    expect(shortenId('a'.repeat(15))).toBe('a'.repeat(15));
  });

  it('keeps head and tail of long ids', () => {
    expect(shortenId('0123456789abcdefghijklmnop')).toBe('0123456789…mnop');
  });
});
