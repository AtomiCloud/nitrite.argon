import { describe, expect, it } from 'vitest';
import { ktmbFxDraftToReq, validateKtmbFxDraft } from './ktmb-fx';

const NOW = new Date('2026-07-10T12:00:00Z');

describe('validateKtmbFxDraft', () => {
  it('accepts a clean immediate rate', () => {
    // Arrange: inputs are inline
    // Act
    const thirdErrors = validateKtmbFxDraft({ rate: '0.3', effectiveAt: '' }, NOW);
    const sixDecimalsErrors = validateKtmbFxDraft({ rate: '0.285714', effectiveAt: '' }, NOW);
    const oneErrors = validateKtmbFxDraft({ rate: '1', effectiveAt: '' }, NOW);
    // Assert
    expect(thirdErrors).toEqual({});
    expect(sixDecimalsErrors).toEqual({});
    expect(oneErrors).toEqual({});
  });

  it('rejects non-positive, out-of-range, imprecise or non-numeric rates', () => {
    // Arrange
    const badRates = ['', '0', '-1', '1000.01', '1001', '0.1234567', 'abc', 'Infinity'];
    // Act
    const rateErrors = badRates.map(rate => validateKtmbFxDraft({ rate, effectiveAt: '' }, NOW).rate);
    // Assert
    for (const error of rateErrors) {
      expect(error).toBe('rateRange');
    }
  });

  it('rejects exponent notation that sneaks past the decimal cap', () => {
    // Arrange: inputs are inline
    // Act
    // Number('1e-7') is finite and in-range, but has 7 effective decimals
    const tinyErrors = validateKtmbFxDraft({ rate: '1e-7', effectiveAt: '' }, NOW);
    const hundredsErrors = validateKtmbFxDraft({ rate: '3e2', effectiveAt: '' }, NOW);
    // Assert
    expect(tinyErrors.rate).toBe('rateRange');
    expect(hundredsErrors.rate).toBe('rateRange');
  });

  it('accepts the inclusive 1000 upper bound', () => {
    // Arrange: inputs are inline
    // Act
    const upperBoundErrors = validateKtmbFxDraft({ rate: '1000', effectiveAt: '' }, NOW);
    // Assert
    expect(upperBoundErrors).toEqual({});
  });

  it('accepts a future effectiveAt and rejects past/invalid ones', () => {
    // Arrange: inputs are inline
    // Act
    const futureErrors = validateKtmbFxDraft({ rate: '0.3', effectiveAt: '2026-07-11T09:00' }, NOW);
    const pastErrors = validateKtmbFxDraft({ rate: '0.3', effectiveAt: '2026-07-09T09:00' }, NOW);
    const garbageErrors = validateKtmbFxDraft({ rate: '0.3', effectiveAt: 'garbage' }, NOW);
    // Assert
    expect(futureErrors).toEqual({});
    expect(pastErrors.effectiveAt).toBe('effectivePast');
    expect(garbageErrors.effectiveAt).toBe('effectiveInvalid');
  });
});

describe('ktmbFxDraftToReq', () => {
  it('parses the rate and nulls an empty effectiveAt (immediate)', () => {
    // Arrange: inputs are inline
    // Act
    const req = ktmbFxDraftToReq({ rate: ' 0.3 ', effectiveAt: '' });
    // Assert
    expect(req).toEqual({
      rate: 0.3,
      effectiveAt: null,
    });
  });

  it('converts a datetime-local value to a UTC ISO instant', () => {
    // Arrange: inputs are inline
    // Act
    const req = ktmbFxDraftToReq({ rate: '0.3', effectiveAt: '2026-07-11T09:00' });
    // Assert
    // datetime-local is read in the runtime's local zone; the wire value must
    // be the equivalent UTC instant
    expect(req.effectiveAt).toBe(new Date('2026-07-11T09:00').toISOString());
  });
});
