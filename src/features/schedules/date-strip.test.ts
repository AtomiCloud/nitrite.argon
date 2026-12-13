import { CalendarDate } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import { STRIP_DAYS, stripDays } from './date-strip';

const today = new CalendarDate(2027, 3, 30);

describe('stripDays', () => {
  it('lists two weeks from today across a month boundary', () => {
    const days = stripDays(today, today);
    expect(days).toHaveLength(STRIP_DAYS);
    expect(days[0].date.toString()).toBe('2027-03-30');
    expect(days[2].date.toString()).toBe('2027-04-01');
    expect(days[0].offset).toBe(0);
  });
  it('appends a selected date beyond the strip (pre-orders far ahead stay reachable)', () => {
    const far = new CalendarDate(2027, 6, 1);
    const days = stripDays(today, far);
    expect(days).toHaveLength(STRIP_DAYS + 1);
    expect(days.at(-1)?.date.toString()).toBe('2027-06-01');
  });
  it('does not duplicate a selected date inside the strip', () => {
    expect(stripDays(today, today.add({ days: 3 }))).toHaveLength(STRIP_DAYS);
  });
});
