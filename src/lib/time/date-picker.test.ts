import { CalendarDate } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import { singaporeToday } from './singapore';
import {
  clampDate,
  DEFAULT_YEAR_SPAN,
  fromPickerDate,
  initialMonth,
  isDayDisabled,
  isWithinBounds,
  monthOptions,
  isCompleteRange,
  joinDateTime,
  nextRange,
  parseIsoDay,
  parseZincDay,
  splitDateTime,
  shiftMonth,
  toIsoDay,
  toPickerDate,
  withMonth,
  withYear,
  yearOptions,
} from './date-picker';

const d = (y: number, m: number, day: number) => new CalendarDate(y, m, day);

describe('bounds', () => {
  it('treats min and max as inclusive and an open bound as no limit', () => {
    // Arrange
    const bounds = { min: d(2026, 12, 10), max: d(2026, 12, 20) };
    // Act / Assert
    expect(isWithinBounds(d(2026, 12, 10), bounds)).toBe(true);
    expect(isWithinBounds(d(2026, 12, 20), bounds)).toBe(true);
    expect(isWithinBounds(d(2026, 12, 9), bounds)).toBe(false);
    expect(isWithinBounds(d(2026, 12, 21), bounds)).toBe(false);
    expect(isWithinBounds(d(1999, 1, 1), {})).toBe(true);
  });

  it('clamps a day back inside the bounds', () => {
    // Arrange
    const bounds = { min: d(2026, 12, 10), max: d(2026, 12, 20) };
    // Act / Assert
    expect(clampDate(d(2026, 1, 1), bounds).toString()).toBe('2026-12-10');
    expect(clampDate(d(2027, 1, 1), bounds).toString()).toBe('2026-12-20');
    expect(clampDate(d(2026, 12, 15), bounds).toString()).toBe('2026-12-15');
  });

  it('closes days outside the bounds and days the page rule closes', () => {
    // Arrange
    const bounds = { min: d(2026, 12, 10) };
    const noSundays = (day: CalendarDate) => day.toDate('UTC').getUTCDay() === 0;
    // Act / Assert
    expect(isDayDisabled(d(2026, 12, 9), bounds)).toBe(true);
    expect(isDayDisabled(d(2026, 12, 11), bounds)).toBe(false);
    expect(isDayDisabled(d(2026, 12, 13), bounds, noSundays)).toBe(true); // a Sunday
    expect(isDayDisabled(d(2026, 12, 14), bounds, noSundays)).toBe(false);
  });
});

describe('visible month', () => {
  const today = d(2026, 12, 17);

  it('opens on the chosen day, else on today, pulled inside the bounds', () => {
    // Act / Assert
    expect(initialMonth({ value: d(2027, 3, 9), today }).toString()).toBe('2027-03-01');
    expect(initialMonth({ value: null, today }).toString()).toBe('2026-12-01');
    expect(initialMonth({ value: undefined, today, min: d(2027, 6, 15) }).toString()).toBe('2027-06-01');
    expect(initialMonth({ value: d(2030, 1, 1), today, max: d(2028, 2, 1) }).toString()).toBe('2028-02-01');
  });

  it('steps by month, crossing years, and refuses to leave the bounds', () => {
    // Arrange
    const bounds = { min: d(2026, 11, 20), max: d(2027, 2, 5) };
    // Act / Assert
    expect(shiftMonth(d(2026, 12, 1), 1, bounds)?.toString()).toBe('2027-01-01');
    expect(shiftMonth(d(2026, 12, 1), -1, bounds)?.toString()).toBe('2026-11-01'); // min's own month stays reachable
    expect(shiftMonth(d(2026, 11, 1), -1, bounds)).toBeNull();
    expect(shiftMonth(d(2027, 2, 1), 1, bounds)).toBeNull();
    expect(shiftMonth(d(2026, 12, 1), 12, {})?.toString()).toBe('2027-12-01');
  });

  it('jumps by month or year dropdown and clamps into the bounds', () => {
    // Arrange
    const bounds = { min: d(2026, 12, 17), max: d(2028, 3, 1) };
    // Act / Assert
    expect(withMonth(d(2027, 5, 1), 9, bounds).toString()).toBe('2027-09-01');
    expect(withYear(d(2027, 5, 1), 2028, bounds).toString()).toBe('2028-03-01'); // May 2028 > max → March 2028
    expect(withYear(d(2027, 5, 1), 2026, bounds).toString()).toBe('2026-12-01'); // May 2026 < min → December 2026
    expect(withYear(d(2027, 5, 1), 2028, {}).toString()).toBe('2028-05-01');
  });
});

describe('dropdown options', () => {
  it('flags the months a year does not allow', () => {
    // Arrange
    const bounds = { min: d(2026, 12, 17), max: d(2027, 2, 10) };
    // Act
    const closed = (y: number) => monthOptions(y, bounds).filter(m => m.disabled).length;
    // Assert
    expect(closed(2026)).toBe(11); // only December 2026 is left
    expect(closed(2027)).toBe(10); // only January and February
    expect(closed(2028)).toBe(12);
    expect(monthOptions(2026, {})).toHaveLength(12);
    expect(monthOptions(2026, {}).every(m => !m.disabled)).toBe(true);
  });

  it('lists years between closed bounds, ascending', () => {
    // Act
    const years = yearOptions({
      anchor: d(2027, 1, 1),
      today: d(2026, 12, 17),
      min: d(2026, 12, 17),
      max: d(2056, 12, 31),
    });
    // Assert
    expect(years[0]).toBe(2026);
    expect(years.at(-1)).toBe(2056);
    expect(years).toHaveLength(31);
  });

  it('reaches DEFAULT_YEAR_SPAN past the anchor and today when a bound is open', () => {
    // Arrange
    const today = d(2026, 12, 17);
    // Act
    const years = yearOptions({ anchor: today, today });
    const farValue = yearOptions({ anchor: d(2090, 1, 1), today });
    // Assert
    expect(years[0]).toBe(2026 - DEFAULT_YEAR_SPAN);
    expect(years.at(-1)).toBe(2026 + DEFAULT_YEAR_SPAN);
    expect(farValue).toContain(2090);
    expect(farValue).toContain(2026);
  });
});

describe('conversions', () => {
  it('round-trips a CalendarDate through the native Date without drifting a day', () => {
    // Arrange
    const day = d(2026, 1, 1);
    // Act
    const back = fromPickerDate(toPickerDate(day));
    // Assert
    expect(back.toString()).toBe('2026-01-01');
    expect(toPickerDate(day).getDate()).toBe(1);
  });

  it('parses and prints ISO days, rejecting impossible dates', () => {
    // Act / Assert
    expect(parseIsoDay('2026-12-17')?.toString()).toBe('2026-12-17');
    expect(parseIsoDay('2026-02-30')).toBeUndefined();
    expect(parseIsoDay('17-12-2026')).toBeUndefined();
    expect(parseIsoDay('')).toBeUndefined();
    expect(parseIsoDay(null)).toBeUndefined();
    expect(toIsoDay(d(2026, 3, 5))).toBe('2026-03-05');
  });
});

describe('Singapore "today"', () => {
  it('is the Singapore day even when UTC is still on the previous one', () => {
    // Arrange: 17:30 UTC on 16 Dec is 01:30 SGT on 17 Dec
    const instant = new Date('2026-12-16T17:30:00Z');
    // Act
    const today = singaporeToday(instant);
    // Assert
    expect(today.toString()).toBe('2026-12-17');
  });
});

describe('wire days and date-times', () => {
  it('reads zinc dd-MM-yyyy days and rejects anything else', () => {
    // Act / Assert
    expect(parseZincDay('29-02-2028')?.toString()).toBe('2028-02-29');
    expect(parseZincDay('29-02-2027')).toBeUndefined();
    expect(parseZincDay('2026-12-17')).toBeUndefined();
    expect(parseZincDay('')).toBeUndefined();
  });

  it('splits and joins a datetime-local value', () => {
    // Arrange
    const value = '2026-12-17T09:30';
    // Act
    const { day, time } = splitDateTime(value);
    // Assert
    expect(day?.toString()).toBe('2026-12-17');
    expect(time).toBe('09:30');
    expect(joinDateTime(day, time)).toBe(value);
  });

  it('treats an empty value as unset and a missing time as midnight', () => {
    // Act / Assert
    expect(splitDateTime('')).toEqual({ day: undefined, time: '' });
    expect(splitDateTime(undefined)).toEqual({ day: undefined, time: '' });
    expect(joinDateTime(undefined, '09:30')).toBe('');
    expect(joinDateTime(d(2026, 12, 17), '')).toBe('2026-12-17T00:00');
  });
});

describe('range picking', () => {
  it('starts a range on the first click and ends it on the second', () => {
    // Act
    const started = nextRange({}, d(2026, 12, 10));
    const ended = nextRange(started, d(2026, 12, 20));
    // Assert
    expect(started.from?.toString()).toBe('2026-12-10');
    expect(started.to).toBeUndefined();
    expect(isCompleteRange(started)).toBe(false);
    expect(ended.from?.toString()).toBe('2026-12-10');
    expect(ended.to?.toString()).toBe('2026-12-20');
    expect(isCompleteRange(ended)).toBe(true);
  });

  it('swaps the ends when the second click is earlier, and allows a one-day range', () => {
    // Arrange
    const started = { from: d(2026, 12, 10) };
    // Act
    const swapped = nextRange(started, d(2026, 12, 3));
    const sameDay = nextRange(started, d(2026, 12, 10));
    // Assert
    expect(swapped.from?.toString()).toBe('2026-12-03');
    expect(swapped.to?.toString()).toBe('2026-12-10');
    expect(sameDay.from?.toString()).toBe('2026-12-10');
    expect(sameDay.to?.toString()).toBe('2026-12-10');
  });

  it('starts over when a finished range is clicked again', () => {
    // Arrange
    const done = { from: d(2026, 12, 3), to: d(2026, 12, 10) };
    // Act
    const restarted = nextRange(done, d(2026, 12, 15));
    // Assert
    expect(restarted.from?.toString()).toBe('2026-12-15');
    expect(restarted.to).toBeUndefined();
  });
});
