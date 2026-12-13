import { describe, expect, it } from 'vitest';
import { dayIso, isoDay, monthDay, readRange, validDay } from './query';

describe('financial report date bounds', () => {
  it('rejects impossible calendar dates instead of silently clamping them', () => {
    expect(validDay('31-02-2026')).toBeNull();
    expect(validDay('29-02-2025')).toBeNull();
    expect(validDay('01-13-2026')).toBeNull();
    expect(validDay('01-01-0000')).toBeNull();
  });
  it('accepts real leap days and round-trips wire dates without a timezone shift', () => {
    expect(validDay('29-02-2028')).toBe('29-02-2028');
    expect(isoDay(dayIso('01-01-2027'))).toBe('01-01-2027');
  });
  it('restores the full end month, including leap years and December', () => {
    expect(monthDay('02-2028', true)).toBe('29-02-2028');
    expect(monthDay('12-2026', true)).toBe('31-12-2026');
    expect(monthDay('11-2026')).toBe('01-11-2026');
  });
  it('falls back to a coherent range for reversed bounds across a year boundary', () => {
    const defaults = { from: '01-06-2026', to: '13-12-2026' };
    expect(readRange('01-01-2027', '31-12-2026', defaults)).toEqual(defaults);
    expect(readRange('31-12-2026', '01-01-2027', defaults)).toEqual({ from: '31-12-2026', to: '01-01-2027' });
  });
});
