import { describe, it, expect } from 'vitest';
import { calcFee, isZeroFee } from './fee';
import { topUpSchema } from './schema';
import { messages } from './test-messages';
describe('money boundaries', () => {
  it('uses banker rounding at half cents, then applies fee cap and amount cap', () => {
    // Arrange: inputs are inline
    // Act
    const roundedDownToEven = calcFee({ percentage: 0, flatAmount: 1.005, cap: null }, 10);
    const roundedUpToEven = calcFee({ percentage: 0, flatAmount: 1.015, cap: null }, 10);
    const atCap = calcFee({ percentage: 20, flatAmount: 5, cap: 2 }, 100);
    const atAmount = calcFee({ percentage: 20, flatAmount: 5, cap: null }, 1);
    const zeroFee = isZeroFee({ percentage: 0, flatAmount: 0 });
    const missingFee = isZeroFee(null);
    // Assert
    expect(roundedDownToEven).toBe(1);
    expect(roundedUpToEven).toBe(1.02);
    expect(atCap).toBe(2);
    expect(atAmount).toBe(1);
    expect(zeroFee).toBe(true);
    expect(missingFee).toBe(false);
  });
  it('accepts the exact S$5 minimum and rejects amounts below it, non-finite or over two decimals', () => {
    // Arrange
    const schema = topUpSchema(messages('en'));
    const rejected = [4.99, 0, Infinity, NaN, 5.001, 5.00000000001];
    // Act
    const minimum = schema.parse({ amount: '5.00' });
    const rejectedResults = rejected.map(amount => schema.safeParse({ amount }));
    const twoDecimals = schema.safeParse({ amount: 10.11 });
    // Assert
    expect(minimum).toEqual({ amount: 5 });
    for (const result of rejectedResults) expect(result.success).toBe(false);
    expect(twoDecimals.success).toBe(true);
  });
});
