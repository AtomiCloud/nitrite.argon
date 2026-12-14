import { describe, expect, it } from 'vitest';
import { calcFee, describeFee, isZeroFee, type DisplayTranslate } from './fee';

const t: DisplayTranslate = (key, v) =>
  ({
    none: 'No fee',
    percentOnly: `${v?.rate}%`,
    flatOnly: `${v?.flat}`,
    both: `${v?.rate}% + ${v?.flat}`,
    capped: `${v?.desc} capped at ${v?.cap}`,
  })[key];

describe('describeFee', () => {
  it('omits the zero part and handles no fee', () => {
    // Arrange: inputs are inline
    // Act
    const noFee = describeFee({ percentage: 0, flatAmount: 0, cap: null }, t, 'en');
    const noFeeCapped = describeFee({ percentage: 0, flatAmount: 0, cap: 20 }, t, 'en');
    const percentOnly = describeFee({ percentage: 4, flatAmount: 0, cap: null }, t, 'en');
    const flatOnly = describeFee({ percentage: 0, flatAmount: 2, cap: null }, t, 'en');
    // Assert
    expect(noFee).toBe('No fee');
    expect(noFeeCapped).toBe('No fee');
    expect(percentOnly).toBe('4%');
    expect(flatOnly).toBe('$2.00');
  });
  it('shows both parts and the cap', () => {
    // Arrange: inputs are inline
    // Act
    const both = describeFee({ percentage: 4, flatAmount: 2, cap: null }, t, 'en');
    const capped = describeFee({ percentage: 50, flatAmount: 0, cap: 20 }, t, 'en');
    // Assert
    expect(both).toBe('4% + $2.00');
    expect(capped).toBe('50% capped at $20.00');
  });
});

describe('calcFee', () => {
  it('uses banker rounding', () => {
    // Arrange: inputs are inline
    // Act
    const fee = calcFee({ percentage: 2.5, flatAmount: 0, cap: null }, 1);
    // Assert
    expect(fee).toBe(0.02);
  });
  it('clamps at cap and at the amount', () => {
    // Arrange: inputs are inline
    // Act
    const atCap = calcFee({ percentage: 50, flatAmount: 0, cap: 20 }, 100);
    const atAmount = calcFee({ percentage: 0, flatAmount: 5, cap: null }, 3);
    // Assert
    expect(atCap).toBe(20);
    expect(atAmount).toBe(3);
  });
});

describe('isZeroFee', () => {
  it('detects zero fee', () => {
    // Arrange: inputs are inline
    // Act
    const zero = isZeroFee({ percentage: 0, flatAmount: 0 });
    const percent = isZeroFee({ percentage: 1, flatAmount: 0 });
    const missing = isZeroFee(null);
    // Assert
    expect(zero).toBe(true);
    expect(percent).toBe(false);
    expect(missing).toBe(false);
  });
});
