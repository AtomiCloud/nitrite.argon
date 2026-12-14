import { describe, expect, it } from 'vitest';
import { buildFeeReq, nowLocalMinute, seedAddDraft, validateAddDraft, type AddDraft } from './add-form';

const ok: AddDraft = { percentage: '4', flatAmount: '2', cap: '', effectiveAt: '' };

describe('validateAddDraft', () => {
  it('accepts a valid draft', () => {
    // Arrange: `ok` is the shared valid draft above
    // Act
    const plain = validateAddDraft(ok);
    const zeroed = validateAddDraft({ ...ok, percentage: '0', flatAmount: '0' });
    // Assert
    expect(plain).toEqual({});
    expect(zeroed).toEqual({});
  });
  it('rejects empty/invalid/out-of-range numbers (empty must not become 0)', () => {
    // Arrange: inputs are inline
    // Act
    const percentEmpty = validateAddDraft({ ...ok, percentage: '' });
    const percentAboveRange = validateAddDraft({ ...ok, percentage: '101' });
    const percentNegative = validateAddDraft({ ...ok, percentage: '-1' });
    const percentText = validateAddDraft({ ...ok, percentage: 'abc' });
    const percentTooPrecise = validateAddDraft({ ...ok, percentage: '1.234' });
    const flatAboveRange = validateAddDraft({ ...ok, flatAmount: '10001' });
    const flatEmpty = validateAddDraft({ ...ok, flatAmount: '' });
    // Assert
    expect(percentEmpty.percentage).toBe('percentRange');
    expect(percentAboveRange.percentage).toBe('percentRange');
    expect(percentNegative.percentage).toBe('percentRange');
    expect(percentText.percentage).toBe('percentRange');
    expect(percentTooPrecise.percentage).toBe('precision');
    expect(flatAboveRange.flatAmount).toBe('flatRange');
    expect(flatEmpty.flatAmount).toBe('flatRange');
  });
  it('cap: empty is uncapped, 0 is invalid', () => {
    // Arrange: inputs are inline
    // Act
    const uncapped = validateAddDraft({ ...ok, cap: '' });
    const zeroCap = validateAddDraft({ ...ok, cap: '0' });
    const capAboveRange = validateAddDraft({ ...ok, cap: '100001' });
    const capTooPrecise = validateAddDraft({ ...ok, cap: '1.999' });
    const halfCap = validateAddDraft({ ...ok, cap: '20.5' });
    // Assert
    expect(uncapped.cap).toBeUndefined();
    expect(zeroCap.cap).toBe('capRange');
    expect(capAboveRange.cap).toBe('capRange');
    expect(capTooPrecise.cap).toBe('capRange');
    expect(halfCap.cap).toBeUndefined();
  });
  it('effectiveAt must be a valid future instant', () => {
    // Arrange
    const now = new Date('2026-12-13T10:00').getTime();
    // Act
    const garbage = validateAddDraft({ ...ok, effectiveAt: 'nope' }, now);
    const past = validateAddDraft({ ...ok, effectiveAt: '2026-12-13T09:00' }, now);
    const tomorrow = validateAddDraft({ ...ok, effectiveAt: '2026-12-14T09:00' }, now);
    // Assert
    expect(garbage.effectiveAt).toBe('effectiveInvalid');
    expect(past.effectiveAt).toBe('effectivePast');
    expect(tomorrow.effectiveAt).toBeUndefined();
  });
});

describe('buildFeeReq', () => {
  it('maps empty cap to null and effectiveAt to UTC ISO', () => {
    // Arrange: inputs are inline
    // Act
    const uncapped = buildFeeReq(ok);
    const r = buildFeeReq({ ...ok, cap: '20', effectiveAt: '2026-12-14T09:00' });
    // Assert
    expect(uncapped).toEqual({ percentage: 4, flatAmount: 2, cap: null, effectiveAt: null });
    expect(r.cap).toBe(20);
    expect(r.effectiveAt).toBe(new Date('2026-12-14T09:00').toISOString());
  });
});

describe('seedAddDraft / nowLocalMinute', () => {
  it('seeds from the current fee, trimming float noise', () => {
    // Arrange: inputs are inline
    // Act
    const seeded = seedAddDraft({ percentage: 2.5000001, flatAmount: 0, cap: 20 });
    const empty = seedAddDraft(null);
    // Assert
    expect(seeded).toEqual({
      percentage: '2.5',
      flatAmount: '0',
      cap: '20',
      effectiveAt: '',
    });
    expect(empty).toEqual({ percentage: '', flatAmount: '', cap: '', effectiveAt: '' });
  });
  it('formats a datetime-local min', () => {
    // Arrange: inputs are inline
    // Act
    const minute = nowLocalMinute(new Date());
    // Assert
    expect(minute).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
