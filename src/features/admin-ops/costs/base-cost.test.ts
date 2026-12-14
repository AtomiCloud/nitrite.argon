import { describe, expect, it } from 'vitest';
import { validateBaseCost } from './base-cost';

describe('validateBaseCost', () => {
  it('requires a value', () => {
    // Arrange
    const blank = '';
    // Act
    const result = validateBaseCost(blank);
    // Assert
    expect(result).toBe('required');
  });
  it('rejects non numbers', () => {
    // Arrange
    const text = 'abc';
    // Act
    const result = validateBaseCost(text);
    // Assert
    expect(result).toBe('invalidNumber');
  });
  it('rejects zero and negatives', () => {
    // Arrange: inputs are inline
    // Act
    const zero = validateBaseCost('0');
    const negative = validateBaseCost('-3');
    // Assert
    expect(zero).toBe('mustBePositive');
    expect(negative).toBe('mustBePositive');
  });
  it('accepts positive numbers', () => {
    // Arrange: inputs are inline
    // Act
    const whole = validateBaseCost('15');
    const decimal = validateBaseCost('15.5');
    // Assert
    expect(whole).toBe('valid');
    expect(decimal).toBe('valid');
  });
});
