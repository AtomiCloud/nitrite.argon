import { describe, expect, it } from 'vitest';
import {
  calendarDateForDisplay,
  filterTimesAtOrAfterBookingCutoff,
  parseZincDate,
  singaporeToday,
  toZincDate,
} from './singapore';

describe('Singapore schedule clock', () => {
  it('uses the same Singapore day and cutoff in UTC SSR and LA runtimes', () => {
    // Arrange
    const originalTimeZone = process.env.TZ;
    const now = new Date('2026-07-10T02:42:00Z'); // 10-Jul 10:42 SGT
    const times = ['08:30:00', '09:45:00', '13:42:00', '13:45:00', '14:00:00'];

    try {
      for (const runtimeTimeZone of ['UTC', 'America/Los_Angeles']) {
        // Arrange: run this pass in the runtime zone under test
        process.env.TZ = runtimeTimeZone;
        // Act
        const today = toZincDate(singaporeToday(now));
        const bookable = filterTimesAtOrAfterBookingCutoff('10-07-2026', times, now);
        // Assert
        expect(today).toBe('10-07-2026');
        expect(bookable).toEqual(['13:42:00', '13:45:00', '14:00:00']);
      }
    } finally {
      if (originalTimeZone == null) delete process.env.TZ;
      else process.env.TZ = originalTimeZone;
    }
  });

  it('uses the Singapore calendar day when UTC and LA are still on the previous day', () => {
    // Arrange
    const instant = new Date('2026-07-09T16:01:00Z'); // 10-Jul 00:01 SGT; 09-Jul in UTC and LA
    // Act
    const today = toZincDate(singaporeToday(instant));
    // Assert
    expect(today).toBe('10-07-2026');
  });

  it('preserves the displayed floating calendar day in UTC and LA runtimes', () => {
    // Arrange
    const originalTimeZone = process.env.TZ;
    const date = parseZincDate('10-07-2026');

    try {
      for (const runtimeTimeZone of ['UTC', 'America/Los_Angeles']) {
        // Arrange: run this pass in the runtime zone under test
        process.env.TZ = runtimeTimeZone;
        // Act
        const displayed = calendarDateForDisplay(date);
        // Assert
        expect([displayed.getFullYear(), displayed.getMonth() + 1, displayed.getDate()]).toEqual([2026, 7, 10]);
      }
    } finally {
      if (originalTimeZone == null) delete process.env.TZ;
      else process.env.TZ = originalTimeZone;
    }
  });

  it('filters both sides of midnight and includes a departure exactly at the cutoff', () => {
    // Arrange
    const now = new Date('2026-07-10T15:30:00Z'); // 10-Jul 23:30 SGT; cutoff is 11-Jul 02:30 SGT
    // Act
    const tonight = filterTimesAtOrAfterBookingCutoff('10-07-2026', ['23:45:00'], now);
    const afterMidnight = filterTimesAtOrAfterBookingCutoff(
      '11-07-2026',
      ['00:30:00', '02:29:00', '02:30:00', '02:31:00', '05:00:00'],
      now,
    );
    // Assert
    expect(tonight).toEqual([]);
    expect(afterMidnight).toEqual(['02:30:00', '02:31:00', '05:00:00']);
  });

  it('round-trips Zinc calendar dates', () => {
    // Arrange: inputs are inline
    // Act
    const wire = toZincDate(parseZincDate('09-11-2026'));
    // Assert
    expect(wire).toBe('09-11-2026');
  });
});
