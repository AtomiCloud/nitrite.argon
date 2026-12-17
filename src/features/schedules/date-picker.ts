import { CalendarDate } from '@internationalized/date';

/** A native Date's local calendar day as a CalendarDate (react-day-picker hands back native dates). */
export function fromPickerDate(d: Date): CalendarDate {
  return new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/**
 * What the travel date becomes after the calendar reports a click.
 * Ported from BunnyBooker: clearing (clicking the chosen day again) falls back to the
 * date already in use, and nothing before today (SGT) can ever be chosen.
 */
export function nextTravelDate(picked: Date | undefined, current: CalendarDate, today: CalendarDate): CalendarDate {
  if (!picked) return current;
  const next = fromPickerDate(picked);
  return next.compare(today) < 0 ? current : next;
}
