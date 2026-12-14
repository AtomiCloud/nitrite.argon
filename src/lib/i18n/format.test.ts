import { describe, it, expect } from 'vitest';
import {
  formatMoney,
  formatNumber,
  formatDate,
  formatDateTime,
  formatTime,
  formatClockTime,
  formatCalendarDate,
} from './format';

// A fixed instant: 2024-01-15T04:00:00Z == 2024-01-15 12:00 (noon) in Asia/Singapore.
// Noon SGT keeps the calendar date stable regardless of the formatter's day boundary.
const INSTANT = new Date('2024-01-15T04:00:00Z');

describe('formatMoney (FR12)', () => {
  it('formats SGD by default with locale-appropriate grouping', () => {
    // Arrange: inputs are inline
    // Act
    const en = formatMoney(1234.5, 'en');
    // Malay renders the ISO code rather than the bare "$" glyph.
    const ms = formatMoney(1234.5, 'ms');
    // Assert
    expect(en).toBe('$1,234.50');
    expect(ms).toContain('SGD');
    expect(ms).toContain('1,234.50');
  });

  it('produces a locale-appropriate money string that differs across locales', () => {
    // Arrange: inputs are inline
    // Act
    const en = formatMoney(1234.5, 'en');
    const ms = formatMoney(1234.5, 'ms');
    // Assert
    expect(en).not.toBe(ms);
  });

  it('honours an explicit currency', () => {
    // Arrange: inputs are inline
    // Act
    const usd = formatMoney(10, 'en', { currency: 'USD' });
    // Assert
    expect(usd).toContain('10.00');
  });
});

describe('formatNumber (FR12)', () => {
  it('applies locale grouping', () => {
    // Arrange: inputs are inline
    // Act
    const formatted = formatNumber(1234567, 'en');
    // Assert
    expect(formatted).toBe('1,234,567');
  });
});

describe('formatDate (FR12)', () => {
  it('renders the same instant in distinct, locale-appropriate forms', () => {
    // Arrange: inputs are inline
    // Act
    const en = formatDate(INSTANT, 'en', { dateStyle: 'long' });
    const zh = formatDate(INSTANT, 'zh', { dateStyle: 'long' });
    const ms = formatDate(INSTANT, 'ms', { dateStyle: 'long' });
    // Assert
    expect(en).toBe('15 January 2024');
    expect(ms).toContain('Januari'); // Malay month name
    expect(zh).toContain('年'); // Chinese year marker

    // All three are genuinely different renderings.
    expect(new Set([en, zh, ms]).size).toBe(3);
  });

  it('accepts ISO strings and numbers, not just Date objects', () => {
    // Arrange: inputs are inline
    // Act
    const fromIso = formatDate('2024-01-15T04:00:00Z', 'en', { dateStyle: 'long' });
    const fromMillis = formatDate(INSTANT.getTime(), 'en', { dateStyle: 'long' });
    // Assert
    expect(fromIso).toBe('15 January 2024');
    expect(fromMillis).toBe('15 January 2024');
  });
});

describe('formatDateTime / formatTime (FR12)', () => {
  it('renders date + time and differs across locales', () => {
    // Arrange: inputs are inline
    // Act
    const en = formatDateTime(INSTANT, 'en');
    const zh = formatDateTime(INSTANT, 'zh');
    const ms = formatDateTime(INSTANT, 'ms');
    // Assert
    // Noon SGT for all three (timezone is pinned to Asia/Singapore).
    expect(en).toContain('2024');
    expect(zh).toContain('年');
    expect(new Set([en, zh, ms]).size).toBe(3);
  });

  it('formatTime renders a clock time in SGT', () => {
    // Arrange: inputs are inline
    // Act
    const time = formatTime(INSTANT, 'en');
    // Assert
    // 04:00Z -> 12:00 (noon) SGT
    expect(time).toMatch(/12[:.]00/);
  });
});

describe('formatClockTime — floating booking/schedule slot (FR12, TZ-safe)', () => {
  // A booking slot of "13:00:00" must read as 1pm in EVERY runtime timezone.
  // The buggy predecessor (`formatTime(new Date('1970-01-01T13:00:00'))`) parses
  // the value as a local instant and then pins output to Asia/Singapore, so a
  // non-SG host (e.g. this suite runs under America/Los_Angeles in CI) shifts it
  // to a different hour. These assertions are the same in any runtime zone.
  it('preserves the wall-clock hour regardless of runtime timezone', () => {
    // Arrange: inputs are inline
    // Act
    // 13:00 -> 1pm, never a shifted hour. Locale chooses the AM/PM rendering.
    const en = formatClockTime('13:00:00', 'en');
    const zh = formatClockTime('13:00:00', 'zh');
    const ms = formatClockTime('13:00:00', 'ms');
    // Assert
    expect(en).toMatch(/\b1[:.]00\s*pm/i);
    expect(zh).toContain('下午'); // Chinese PM marker
    expect(zh).toMatch(/1[:.]00/);
    expect(ms).toMatch(/1[:.]00/);
    // The shifted hour that the old SG-pinned path would produce here must NOT
    // appear (04:30 on this LA-runtime host; varies elsewhere, but never 1pm).
    expect(en).not.toMatch(/4[:.]30/);
  });

  it('accepts both HH:mm and HH:mm:ss and differs across locales', () => {
    // Arrange: inputs are inline
    // Act
    const hhMm = formatClockTime('09:05', 'en');
    const hhMmSs = formatClockTime('09:05:00', 'en');
    const en = formatClockTime('13:00:00', 'en');
    const zh = formatClockTime('13:00:00', 'zh');
    // Assert
    expect(hhMm).toBe(hhMmSs);
    expect(en).not.toBe(zh);
  });

  it('honours formatter options (e.g. hourCycle)', () => {
    // Arrange: inputs are inline
    // Act
    // schedules passes { hourCycle: 'h12' }; 13:00 -> a 1 o'clock rendering.
    const formatted = formatClockTime('13:00:00', 'en', { hourCycle: 'h12' });
    // Assert
    expect(formatted).toMatch(/\b1[:.]00/);
  });

  it('degrades gracefully on a missing/empty value (no throw)', () => {
    // Arrange: inputs are inline
    // Act
    const nullValue = () => formatClockTime(null, 'en');
    const undefinedValue = () => formatClockTime(undefined, 'en');
    // Assert
    expect(nullValue).not.toThrow();
    expect(undefinedValue).not.toThrow();
  });
});

describe('formatCalendarDate — floating calendar day (FR12, TZ-safe)', () => {
  // `date-fns parse(…, new Date())` and `DateValue.toDate(getLocalTimeZone())`
  // both yield a Date at LOCAL midnight of the intended day. formatCalendarDate
  // re-anchors that day to UTC midnight so the rendered day never shifts, unlike
  // formatDate which pins to Asia/Singapore (correct only for real instants).
  const localMidnight = new Date(2024, 0, 15); // 15 Jan 2024, local midnight

  it('renders the intended calendar day, not shifted by the runtime zone', () => {
    // Arrange: the localMidnight fixture is shared at describe scope
    // Act
    const en = formatCalendarDate(localMidnight, 'en');
    const zh = formatCalendarDate(localMidnight, 'zh');
    const ms = formatCalendarDate(localMidnight, 'ms');
    // Assert
    expect(en).toBe('15 Jan 2024');
    expect(zh).toBe('2024年1月15日');
    expect(ms).toBe('15 Jan 2024');
  });

  it('honours dateStyle options used by the pickers', () => {
    // Arrange: the localMidnight fixture is shared at describe scope
    // Act
    const en = formatCalendarDate(localMidnight, 'en', { dateStyle: 'long' });
    const ms = formatCalendarDate(localMidnight, 'ms', { dateStyle: 'long' });
    // Assert
    expect(en).toBe('15 January 2024');
    expect(ms).toContain('Januari');
  });

  it('supports granular date parts without mixing them with dateStyle', () => {
    // Arrange: the localMidnight fixture is shared at describe scope
    // Act
    const short = formatCalendarDate(localMidnight, 'en', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
    // Assert
    expect(short).toBe('15 Jan 24');
  });
});
