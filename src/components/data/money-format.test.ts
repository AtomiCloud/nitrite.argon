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

  it('treats an amount that rounds to zero cents as zero: no sign, no colour', () => {
    // arrange / act
    const parts = moneyParts(-0.004, 'en', { signed: true, tone: 'delta' });

    // assert
    expect(parts).toEqual({ text: '$0.00', sign: 'zero', tone: null });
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
