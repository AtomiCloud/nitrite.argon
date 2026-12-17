import { describe, expect, it } from 'vitest';
import { MINUS, formatSignedMoney, moneyParts } from './money-format';

describe('moneyParts', () => {
  it('prints a loss with a true minus and marks it destructive', () => {
    // arrange
    const value = -12;

    // act
    const parts = moneyParts(value, 'en');

    // assert
    expect(parts.text).toBe(`${MINUS}$12.00`);
    expect(parts.text).not.toContain('-');
    expect(parts).toMatchObject({ sign: 'loss', tone: 'destructive' });
  });

  it('keeps gains plain by default and green with tone delta', () => {
    // arrange / act
    const plain = moneyParts(50, 'en');
    const delta = moneyParts(50, 'en', { tone: 'delta' });

    // assert
    expect(plain).toEqual({ text: '$50.00', sign: 'gain', tone: null });
    expect(delta.tone).toBe('success');
  });

  it('adds a plus to gains only when signed', () => {
    // arrange / act
    const signed = moneyParts(50, 'en', { signed: true });
    const unsigned = moneyParts(50, 'en');

    // assert
    expect(signed.text).toBe('+$50.00');
    expect(unsigned.text).toBe('$50.00');
  });

  it('treats an amount that genuinely prints as zero as zero: no sign, no colour', () => {
    // arrange / act
    const parts = moneyParts(-0.004, 'en', { signed: true, tone: 'delta' });

    // assert
    expect(parts).toEqual({ text: '$0.00', sign: 'zero', tone: null });
  });

  it('rounds half-cent ties exactly like Intl, for gains and losses', () => {
    // arrange
    const intl = (v: number) => new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(v);

    // act
    const tieLoss = moneyParts(-1.125, 'en');
    const tieGain = moneyParts(1.005, 'en');
    const halfCent = moneyParts(-0.005, 'en', { tone: 'delta' });

    // assert: same digits as Intl, only the minus is swapped
    expect(tieLoss.text).toBe(intl(-1.125).replace('-', MINUS));
    expect(tieLoss.text).toBe(`${MINUS}$1.13`);
    expect(tieGain.text).toBe(intl(1.005));
    expect(tieGain.text).toBe('$1.01');
    // -0.005 prints as $0.01, so it is a (red) loss, not a silent $0.00
    expect(halfCent).toEqual({ text: `${MINUS}$0.01`, sign: 'loss', tone: 'destructive' });
  });

  it('tone none never colours, even a loss', () => {
    // arrange / act
    const parts = moneyParts(-3, 'en', { tone: 'none' });

    // assert
    expect(parts.text).toBe(`${MINUS}$3.00`);
    expect(parts.tone).toBeNull();
  });

  it('uses the given currency', () => {
    // arrange / act
    const text = formatSignedMoney(-1000, 'en', { currency: 'MYR' });

    // assert
    expect(text.startsWith(MINUS)).toBe(true);
    expect(text).toContain('1,000.00');
  });
});
