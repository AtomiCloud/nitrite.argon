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
  it('zero fee', () => expect(describeFee({ percentage: 0, flatAmount: 0, cap: 20 }, t, fmt)).toBe('No fee'));
  it('percent only', () => expect(describeFee({ percentage: 4, flatAmount: 0 }, t, fmt)).toBe('4%'));
  it('flat only', () => expect(describeFee({ percentage: 0, flatAmount: 2 }, t, fmt)).toBe('S$2.00'));
  it('both', () => expect(describeFee({ percentage: 4, flatAmount: 2 }, t, fmt)).toBe('4% + S$2.00'));
  it('cap appended', () =>
    expect(describeFee({ percentage: 50, flatAmount: 0, cap: 20 }, t, fmt)).toBe('50% capped at S$20.00'));
});

describe('calcFee', () => {
  it('flat + percentage, banker-rounded', () => expect(calcFee({ percentage: 2.5, flatAmount: 0 }, 1)).toBe(0.02));
  it('is capped', () => expect(calcFee({ percentage: 50, flatAmount: 0, cap: 3 }, 20)).toBe(3));
  it('never exceeds the amount', () => expect(calcFee({ percentage: 0, flatAmount: 5 }, 2)).toBe(2));
});
