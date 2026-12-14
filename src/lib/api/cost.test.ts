import { describe, expect, it } from 'vitest';
import { priceQuote, samePriceQuote } from './cost';

describe('live price quote comparison', () => {
  it('accepts the exact same server quote', () => {
    // Arrange: inputs are inline
    // Act
    const same = samePriceQuote('15', '15');
    const changed = samePriceQuote('15', '15.01');
    // Assert
    expect(same).toBe(true);
    expect(changed).toBe(false);
  });

  it('detects a valid sub-cent change', () => {
    // Arrange: inputs are inline
    // Act
    const same = samePriceQuote('13.2563635034720316', '13.256363503472032');
    // Assert
    expect(same).toBe(false);
  });

  it('rejects invalid values', () => {
    // Arrange: inputs are inline
    // Act
    const bothEmpty = samePriceQuote('', '');
    const undefinedLeft = samePriceQuote(undefined, '15');
    const numberLeft = samePriceQuote(15, '15');
    // Assert
    expect(bothEmpty).toBe(false);
    expect(undefinedLeft).toBe(false);
    expect(numberLeft).toBe(false);
  });
});

describe('price quote rollout', () => {
  it('prefers the exact server token over the rounded JSON number', () => {
    // Arrange: inputs are inline
    // Act
    const quote = priceQuote({ final: 13.256363503472032, quote: '13.2563635034720316' });
    // Assert
    expect(quote).toBe('13.2563635034720316');
  });

  it('keeps working against Zinc versions without a quote token', () => {
    // Arrange: inputs are inline
    // Act
    const number = priceQuote({ final: 15, quote: undefined });
    const notANumber = priceQuote({ final: Number.NaN, quote: undefined });
    // Assert
    expect(number).toBe('15');
    expect(notANumber).toBe('');
  });
});
