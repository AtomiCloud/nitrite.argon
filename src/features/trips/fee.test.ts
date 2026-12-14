import { describe, expect, it } from 'vitest';
import { calcFee, describeFee } from './fee';

const t = (key: string, v: Record<string, string> = {}) =>
  ({
    none: 'No fee',
    percentOnly: `${v.rate}%`,
    flatOnly: `${v.flat}`,
    both: `${v.rate}% + ${v.flat}`,
    capped: `${v.desc} capped at ${v.cap}`,
  })[key] as string;
const fmt = { money: (v: number) => `S$${v.toFixed(2)}`, number: (v: number) => String(v) };

describe('describeFee', () => {
  it('zero fee', () => {
    // Arrange: inputs are inline
    // Act
    const text = describeFee({ percentage: 0, flatAmount: 0, cap: 20 }, t, fmt);
    // Assert
    expect(text).toBe('No fee');
  });
  it('percent only', () => {
    // Arrange: inputs are inline
    // Act
    const text = describeFee({ percentage: 4, flatAmount: 0 }, t, fmt);
    // Assert
    expect(text).toBe('4%');
  });
  it('flat only', () => {
    // Arrange: inputs are inline
    // Act
    const text = describeFee({ percentage: 0, flatAmount: 2 }, t, fmt);
    // Assert
    expect(text).toBe('S$2.00');
  });
  it('both', () => {
    // Arrange: inputs are inline
    // Act
    const text = describeFee({ percentage: 4, flatAmount: 2 }, t, fmt);
    // Assert
    expect(text).toBe('4% + S$2.00');
  });
  it('cap appended', () => {
    // Arrange: inputs are inline
    // Act
    const text = describeFee({ percentage: 50, flatAmount: 0, cap: 20 }, t, fmt);
    // Assert
    expect(text).toBe('50% capped at S$20.00');
  });
});

describe('calcFee', () => {
  it('flat + percentage, banker-rounded', () => {
    // Arrange: inputs are inline
    // Act
    const fee = calcFee({ percentage: 2.5, flatAmount: 0 }, 1);
    // Assert
    expect(fee).toBe(0.02);
  });
  it('is capped', () => {
    // Arrange: inputs are inline
    // Act
    const fee = calcFee({ percentage: 50, flatAmount: 0, cap: 3 }, 20);
    // Assert
    expect(fee).toBe(3);
  });
  it('never exceeds the amount', () => {
    // Arrange: inputs are inline
    // Act
    const fee = calcFee({ percentage: 0, flatAmount: 5 }, 2);
    // Assert
    expect(fee).toBe(2);
  });
});
