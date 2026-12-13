import { describe, expect, it } from 'vitest';
import { buildFeeReq, nowLocalMinute, seedAddDraft, validateAddDraft, type AddDraft } from './add-form';

const ok: AddDraft = { percentage: '4', flatAmount: '2', cap: '', effectiveAt: '' };

describe('validateAddDraft', () => {
  it('accepts a valid draft', () => {
    expect(validateAddDraft(ok)).toEqual({});
    expect(validateAddDraft({ ...ok, percentage: '0', flatAmount: '0' })).toEqual({});
  });
  it('rejects empty/invalid/out-of-range numbers (empty must not become 0)', () => {
    expect(validateAddDraft({ ...ok, percentage: '' }).percentage).toBe('percentRange');
    expect(validateAddDraft({ ...ok, percentage: '101' }).percentage).toBe('percentRange');
    expect(validateAddDraft({ ...ok, percentage: '-1' }).percentage).toBe('percentRange');
    expect(validateAddDraft({ ...ok, percentage: 'abc' }).percentage).toBe('percentRange');
    expect(validateAddDraft({ ...ok, percentage: '1.234' }).percentage).toBe('precision');
    expect(validateAddDraft({ ...ok, flatAmount: '10001' }).flatAmount).toBe('flatRange');
    expect(validateAddDraft({ ...ok, flatAmount: '' }).flatAmount).toBe('flatRange');
  });
  it('cap: empty is uncapped, 0 is invalid', () => {
    expect(validateAddDraft({ ...ok, cap: '' }).cap).toBeUndefined();
    expect(validateAddDraft({ ...ok, cap: '0' }).cap).toBe('capRange');
    expect(validateAddDraft({ ...ok, cap: '100001' }).cap).toBe('capRange');
    expect(validateAddDraft({ ...ok, cap: '1.999' }).cap).toBe('capRange');
    expect(validateAddDraft({ ...ok, cap: '20.5' }).cap).toBeUndefined();
  });
  it('effectiveAt must be a valid future instant', () => {
    const now = new Date('2026-12-13T10:00').getTime();
    expect(validateAddDraft({ ...ok, effectiveAt: 'nope' }, now).effectiveAt).toBe('effectiveInvalid');
    expect(validateAddDraft({ ...ok, effectiveAt: '2026-12-13T09:00' }, now).effectiveAt).toBe('effectivePast');
    expect(validateAddDraft({ ...ok, effectiveAt: '2026-12-14T09:00' }, now).effectiveAt).toBeUndefined();
  });
});

describe('buildFeeReq', () => {
  it('maps empty cap to null and effectiveAt to UTC ISO', () => {
    expect(buildFeeReq(ok)).toEqual({ percentage: 4, flatAmount: 2, cap: null, effectiveAt: null });
    const r = buildFeeReq({ ...ok, cap: '20', effectiveAt: '2026-12-14T09:00' });
    expect(r.cap).toBe(20);
    expect(r.effectiveAt).toBe(new Date('2026-12-14T09:00').toISOString());
  });
});

describe('seedAddDraft / nowLocalMinute', () => {
  it('seeds from the current fee, trimming float noise', () => {
    expect(seedAddDraft({ percentage: 2.5000001, flatAmount: 0, cap: 20 })).toEqual({
      percentage: '2.5',
      flatAmount: '0',
      cap: '20',
      effectiveAt: '',
    });
    expect(seedAddDraft(null)).toEqual({ percentage: '', flatAmount: '', cap: '', effectiveAt: '' });
  });
  it('formats a datetime-local min', () => {
    expect(nowLocalMinute(new Date())).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
