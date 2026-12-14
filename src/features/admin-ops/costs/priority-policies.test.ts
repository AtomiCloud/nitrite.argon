import { describe, expect, it } from 'vitest';
import type { PriorityPolicyRes } from '@/lib/api/core/data-contracts';
import { buildPolicies, emptyPolicyDraft, parsePolicies, policyDraftValid } from './priority-policies';

describe('unified priority policy drafts', () => {
  it('round-trips wire -> draft -> wire', () => {
    // Arrange
    const wire: PriorityPolicyRes[] = [
      {
        name: 'vip anytime',
        allow: true,
        target: { matchMode: 'Any', matches: [{ matchType: 'Role', value: 'vip' }] },
        windowStartSgt: '14:00:00',
        windowEndSgt: '16:00:00',
        minHoursToDeparture: 6,
        maxHoursToDeparture: 48,
        feeKind: 'Percent',
        feeValue: 12.5,
        slotCap: 3,
      },
      {
        name: 'deny the rest',
        allow: false,
        target: null,
        windowStartSgt: null,
        windowEndSgt: null,
        minHoursToDeparture: null,
        maxHoursToDeparture: null,
        feeKind: 'Flat',
        feeValue: 0,
        slotCap: null,
      },
    ];
    // Act
    const built = buildPolicies(parsePolicies(wire));
    // Assert
    expect(built).toEqual(wire);
  });

  it('deny rules drop fee and cap on build', () => {
    // Arrange
    const d = {
      ...emptyPolicyDraft(),
      name: 'x',
      allow: false,
      feeKind: 'Percent' as const,
      feeValue: '25',
      slotCap: '5',
    };
    // Act
    const built = buildPolicies([d])[0];
    // Assert
    expect(built.feeKind).toBe('Flat');
    expect(built.feeValue).toBe(0);
    expect(built.slotCap).toBeNull();
  });

  it('validates like zinc: name, window pairing, hour bounds, fee ranges, cap', () => {
    // Arrange
    const ok = { ...emptyPolicyDraft(), name: 'ok' };
    // Act
    const named = policyDraftValid(ok);
    const unnamed = policyDraftValid({ ...ok, name: '' });
    const windowStartOnly = policyDraftValid({ ...ok, winStart: '14:00:00' });
    const windowPair = policyDraftValid({ ...ok, winStart: '14:00:00', winEnd: '16:00:00' });
    const negativeMinHours = policyDraftValid({ ...ok, minHours: '-1' });
    const invertedHours = policyDraftValid({ ...ok, minHours: '48', maxHours: '24' });
    const orderedHours = policyDraftValid({ ...ok, minHours: '24', maxHours: '48' });
    const nonNumericFee = policyDraftValid({ ...ok, feeValue: 'abc' });
    const oversizedFee = policyDraftValid({ ...ok, feeValue: '10001' });
    const percentOverHundred = policyDraftValid({ ...ok, feeKind: 'Percent', feeValue: '101' });
    const percentInRange = policyDraftValid({ ...ok, feeKind: 'Percent', feeValue: '15' });
    const zeroSlotCap = policyDraftValid({ ...ok, slotCap: '0' });
    const positiveSlotCap = policyDraftValid({ ...ok, slotCap: '3' });
    const denyRuleWithBadFeeAndCap = policyDraftValid({ ...ok, allow: false, feeValue: 'abc', slotCap: '0' });
    // Assert
    expect(named).toBe(true);
    expect(unnamed).toBe(false);
    expect(windowStartOnly).toBe(false);
    expect(windowPair).toBe(true);
    expect(negativeMinHours).toBe(false);
    expect(invertedHours).toBe(false);
    expect(orderedHours).toBe(true);
    expect(nonNumericFee).toBe(false);
    expect(oversizedFee).toBe(false);
    expect(percentOverHundred).toBe(false);
    expect(percentInRange).toBe(true);
    expect(zeroSlotCap).toBe(false);
    expect(positiveSlotCap).toBe(true);
    // deny rules skip fee/cap validation entirely
    expect(denyRuleWithBadFeeAndCap).toBe(true);
  });

  it('parses missing fields defensively', () => {
    // Arrange: inputs are inline
    // Act
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const drafts = parsePolicies([{ name: 'x' } as any]);
    // Assert
    expect(drafts[0]).toEqual({
      name: 'x',
      allow: false,
      target: null,
      winStart: '',
      winEnd: '',
      minHours: '',
      maxHours: '',
      feeKind: 'Flat',
      feeValue: '0',
      slotCap: '',
    });
  });
});
