import { describe, it, expect } from 'vitest';
import { calcFee, isZeroFee } from './fee';
import { topUpSchema } from './schema';
import { messages } from './test-messages';
describe('money boundaries', () => {
  it('uses banker rounding at half cents, then applies fee cap and amount cap', () => {
    expect(calcFee({ percentage: 0, flatAmount: 1.005, cap: null }, 10)).toBe(1);
    expect(calcFee({ percentage: 0, flatAmount: 1.015, cap: null }, 10)).toBe(1.02);
    expect(calcFee({ percentage: 20, flatAmount: 5, cap: 2 }, 100)).toBe(2);
    expect(calcFee({ percentage: 20, flatAmount: 5, cap: null }, 1)).toBe(1);
    expect(isZeroFee({ percentage: 0, flatAmount: 0 })).toBe(true);
    expect(isZeroFee(null)).toBe(false);
  });
  it('accepts the exact S$5 minimum and rejects amounts below it, non-finite or over two decimals', () => {
    const schema = topUpSchema(messages('en'));
    expect(schema.parse({ amount: '5.00' })).toEqual({ amount: 5 });
    for (const amount of [4.99, 0, Infinity, NaN, 5.001, 5.00000000001])
      expect(schema.safeParse({ amount }).success).toBe(false);
    expect(schema.safeParse({ amount: 10.11 }).success).toBe(true);
  });
});
