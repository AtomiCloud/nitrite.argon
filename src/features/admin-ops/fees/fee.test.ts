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
    expect(describeFee({ percentage: 0, flatAmount: 0, cap: null }, t, 'en')).toBe('No fee');
    expect(describeFee({ percentage: 0, flatAmount: 0, cap: 20 }, t, 'en')).toBe('No fee');
    expect(describeFee({ percentage: 4, flatAmount: 0, cap: null }, t, 'en')).toBe('4%');
    expect(describeFee({ percentage: 0, flatAmount: 2, cap: null }, t, 'en')).toBe('$2.00');
  });
  it('shows both parts and the cap', () => {
    expect(describeFee({ percentage: 4, flatAmount: 2, cap: null }, t, 'en')).toBe('4% + $2.00');
    expect(describeFee({ percentage: 50, flatAmount: 0, cap: 20 }, t, 'en')).toBe('50% capped at $20.00');
  });
});

describe('calcFee', () => {
  it('uses banker rounding', () => {
    expect(calcFee({ percentage: 2.5, flatAmount: 0, cap: null }, 1)).toBe(0.02);
  });
  it('clamps at cap and at the amount', () => {
    expect(calcFee({ percentage: 50, flatAmount: 0, cap: 20 }, 100)).toBe(20);
    expect(calcFee({ percentage: 0, flatAmount: 5, cap: null }, 3)).toBe(3);
  });
});

describe('isZeroFee', () => {
  it('detects zero fee', () => {
    expect(isZeroFee({ percentage: 0, flatAmount: 0 })).toBe(true);
    expect(isZeroFee({ percentage: 1, flatAmount: 0 })).toBe(false);
    expect(isZeroFee(null)).toBe(false);
  });
});
