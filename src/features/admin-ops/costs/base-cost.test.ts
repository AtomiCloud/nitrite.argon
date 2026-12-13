import { describe, expect, it } from 'vitest';
import { validateBaseCost } from './base-cost';

describe('validateBaseCost', () => {
  it('requires a value', () => expect(validateBaseCost('')).toBe('required'));
  it('rejects non numbers', () => expect(validateBaseCost('abc')).toBe('invalidNumber'));
  it('rejects zero and negatives', () => {
    expect(validateBaseCost('0')).toBe('mustBePositive');
    expect(validateBaseCost('-3')).toBe('mustBePositive');
  });
  it('accepts positive numbers', () => {
    expect(validateBaseCost('15')).toBe('valid');
    expect(validateBaseCost('15.5')).toBe('valid');
  });
});
