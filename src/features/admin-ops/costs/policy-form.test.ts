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
    expect(amountError('', 'flat')).toBe('amountInvalid');
    expect(amountError('0', 'flat')).toBe('amountInvalid');
    expect(amountError('1.234', 'flat')).toBe('amountInvalid');
  });
  it('caps percent at 100', () => {
    expect(amountError('100', 'percent')).toBeNull();
    expect(amountError('100.5', 'percent')).toBe('percentRange');
    expect(amountError('150', 'flat')).toBeNull();
  });
});

describe('policy draft', () => {
  it('seeds a discount and maps lead to leadTimeUnderHours', () => {
    const d = seedPolicy(base);
    expect(d.sign).toBe('-');
    expect(d.amount).toBe('2.5');
    const req = buildPolicyReq(d);
    expect(req).toMatchObject({ amount: -2.5, leadTimeUnderHours: 12, matchDayOfWeek: 'Friday', isPercentage: false });
  });
  it('validates name and amount', () => {
    const d = { ...seedPolicy(null), matchers: emptyMatchers() };
    expect(validatePolicy(d).errors).toEqual(['nameRequired', 'amountInvalid']);
  });
  it('toggle sends the full body', () => {
    expect(policyToReq(base, false)).toEqual({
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
