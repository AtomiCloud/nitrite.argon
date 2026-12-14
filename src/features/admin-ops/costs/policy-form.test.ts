import { describe, expect, it } from 'vitest';
import type { CostPolicyPrincipalRes } from '@/lib/api/core/data-contracts';
import { emptyMatchers } from '../shared/matchers';
import { amountError, buildPolicyReq, policyToReq, seedPolicy, validatePolicy } from './policy-form';

const base: CostPolicyPrincipalRes = {
  id: 'p1',
  createdAt: '2026-01-01T00:00:00Z',
  name: 'Late',
  enabled: true,
  matchDate: null,
  matchTime: null,
  matchDayOfWeek: 'Friday',
  matchDirection: 'WToJ',
  leadTimeUnderHours: 12,
  amount: -2.5,
  isPercentage: false,
  effectiveAt: null,
  expiresAt: null,
};

describe('amountError', () => {
  it('rejects empty, non positive and > 2dp', () => {
    // Arrange: inputs are inline
    // Act
    const empty = amountError('', 'flat');
    const zero = amountError('0', 'flat');
    const threeDecimals = amountError('1.234', 'flat');
    // Assert
    expect(empty).toBe('amountInvalid');
    expect(zero).toBe('amountInvalid');
    expect(threeDecimals).toBe('amountInvalid');
  });
  it('caps percent at 100', () => {
    // Arrange: inputs are inline
    // Act
    const fullPercent = amountError('100', 'percent');
    const overPercent = amountError('100.5', 'percent');
    const largeFlat = amountError('150', 'flat');
    // Assert
    expect(fullPercent).toBeNull();
    expect(overPercent).toBe('percentRange');
    expect(largeFlat).toBeNull();
  });
});

describe('policy draft', () => {
  it('seeds a discount and maps lead to leadTimeUnderHours', () => {
    // Arrange: `base` is the shared policy fixture above
    // Act
    const d = seedPolicy(base);
    // Assert
    expect(d.sign).toBe('-');
    expect(d.amount).toBe('2.5');
    // Act
    const req = buildPolicyReq(d);
    // Assert
    expect(req).toMatchObject({ amount: -2.5, leadTimeUnderHours: 12, matchDayOfWeek: 'Friday', isPercentage: false });
  });
  it('validates name and amount', () => {
    // Arrange
    const d = { ...seedPolicy(null), matchers: emptyMatchers() };
    // Act
    const result = validatePolicy(d);
    // Assert
    expect(result.errors).toEqual(['nameRequired', 'amountInvalid']);
  });
  it('toggle sends the full body', () => {
    // Arrange: inputs are inline
    // Act
    const req = policyToReq(base, false);
    // Assert
    expect(req).toEqual({
      name: 'Late',
      enabled: false,
      matchDate: null,
      matchTime: null,
      matchDayOfWeek: 'Friday',
      matchDirection: 'WToJ',
      leadTimeUnderHours: 12,
      amount: -2.5,
      isPercentage: false,
      effectiveAt: null,
      expiresAt: null,
    });
  });
});
