import { describe, expect, it } from 'vitest';
import { dayIso, isoDay, monthDay, readRange, validDay } from './query';

describe('financial report date bounds', () => {
  it('rejects impossible calendar dates instead of silently clamping them', () => {
    // Arrange: inputs are inline
    // Act
    const february30 = validDay('31-02-2026');
    const nonLeapFebruary29 = validDay('29-02-2025');
    const month13 = validDay('01-13-2026');
    const yearZero = validDay('01-01-0000');
    // Assert
    expect(february30).toBeNull();
    expect(nonLeapFebruary29).toBeNull();
    expect(month13).toBeNull();
    expect(yearZero).toBeNull();
  });
  it('accepts real leap days and round-trips wire dates without a timezone shift', () => {
    // Arrange: inputs are inline
    // Act
    const leapDay = validDay('29-02-2028');
    const roundTripped = isoDay(dayIso('01-01-2027'));
    // Assert
    expect(leapDay).toBe('29-02-2028');
    expect(roundTripped).toBe('01-01-2027');
  });
  it('restores the full end month, including leap years and December', () => {
    // Arrange: inputs are inline
    // Act
    const leapFebruary = monthDay('02-2028', true);
    const december = monthDay('12-2026', true);
    const novemberStart = monthDay('11-2026');
    // Assert
    expect(leapFebruary).toBe('29-02-2028');
    expect(december).toBe('31-12-2026');
    expect(novemberStart).toBe('01-11-2026');
  });
  it('falls back to a coherent range for reversed bounds across a year boundary', () => {
    // Arrange
    const defaults = { from: '01-06-2026', to: '13-12-2026' };
    // Act
    const reversed = readRange('01-01-2027', '31-12-2026', defaults);
    const ascending = readRange('31-12-2026', '01-01-2027', defaults);
    // Assert
    expect(reversed).toEqual(defaults);
    expect(ascending).toEqual({ from: '31-12-2026', to: '01-01-2027' });
  });
});
