import { CalendarDate } from '@internationalized/date';

/**
 * Pure logic behind the shared DatePicker (src/components/ui/date-picker.tsx).
 * Everything works on zone-less CalendarDates; "today" is always the Singapore day
 * (see singaporeToday), never the browser's.
 */

export type DateBounds = { min?: CalendarDate; max?: CalendarDate };

/** How many years either side of the anchor the year dropdown offers when a bound is open. */
export const DEFAULT_YEAR_SPAN = 30;

const first = (d: Pick<CalendarDate, 'year' | 'month'>) => new CalendarDate(d.year, d.month, 1);

/** `min` / `max` are both inclusive; an open bound never restricts. */
export function isWithinBounds(day: CalendarDate, { min, max }: DateBounds): boolean {
  if (min && day.compare(min) < 0) return false;
  if (max && day.compare(max) > 0) return false;
  return true;
}

/** Pull a day back inside [min, max]. */
export function clampDate(day: CalendarDate, { min, max }: DateBounds): CalendarDate {
  if (min && day.compare(min) < 0) return min;
  if (max && day.compare(max) > 0) return max;
  return day;
}

/** A day can be picked when it is inside the bounds and the page's own rule (if any) does not close it. */
export function isDayDisabled(
  day: CalendarDate,
  bounds: DateBounds,
  isDateDisabled?: (day: CalendarDate) => boolean,
): boolean {
  return !isWithinBounds(day, bounds) || (isDateDisabled?.(day) ?? false);
}

/** The month the calendar opens on: the chosen day's month, else today's, pulled inside the bounds. */
export function initialMonth(args: { value?: CalendarDate | null; today: CalendarDate } & DateBounds): CalendarDate {
  const { value, today, min, max } = args;
  return first(clampDate(value ?? today, { min, max }));
}

/** Move the visible month by `delta`, or `null` when that month lies entirely outside the bounds. */
export function shiftMonth(month: CalendarDate, delta: number, { min, max }: DateBounds): CalendarDate | null {
  const next = first(month.add({ months: delta }));
  if (min && next.compare(first(min)) < 0) return null;
  if (max && next.compare(first(max)) > 0) return null;
  return next;
}

/** Jump the visible month to a given month number (1-12) of its year, staying inside the bounds. */
export function withMonth(month: CalendarDate, monthNumber: number, bounds: DateBounds): CalendarDate {
  return clampMonth(new CalendarDate(month.year, monthNumber, 1), bounds);
}

/** Jump the visible month to a given year, keeping the month number where the bounds allow. */
export function withYear(month: CalendarDate, year: number, bounds: DateBounds): CalendarDate {
  return clampMonth(new CalendarDate(year, month.month, 1), bounds);
}

function clampMonth(month: CalendarDate, { min, max }: DateBounds): CalendarDate {
  if (min && month.compare(first(min)) < 0) return first(min);
  if (max && month.compare(first(max)) > 0) return first(max);
  return month;
}

/** The 12 months of a year, flagging the ones the bounds close. */
export function monthOptions(year: number, { min, max }: DateBounds): { month: number; disabled: boolean }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const start = new CalendarDate(year, month, 1);
    const end = start.set({ day: start.calendar.getDaysInMonth(start) });
    return { month, disabled: Boolean((min && end.compare(min) < 0) || (max && start.compare(max) > 0)) };
  });
}

/**
 * The years the dropdown offers, ascending. A closed bound sets the edge; an open one
 * reaches DEFAULT_YEAR_SPAN years past the anchor (the chosen year or today's, whichever
 * is further out) so the list always contains the value and today.
 */
export function yearOptions(args: { anchor: CalendarDate; today: CalendarDate } & DateBounds): number[] {
  const { anchor, today, min, max } = args;
  const lo = min?.year ?? Math.min(anchor.year, today.year) - DEFAULT_YEAR_SPAN;
  const hi = max?.year ?? Math.max(anchor.year, today.year) + DEFAULT_YEAR_SPAN;
  return Array.from({ length: Math.max(hi - lo + 1, 1) }, (_, i) => lo + i);
}

/** react-day-picker speaks native Dates (local calendar fields); read the day off them. */
export function fromPickerDate(d: Date): CalendarDate {
  return new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/**
 * The native Date react-day-picker and Intl need for a CalendarDate: same Y/M/D in the
 * runtime's local zone (never an instant, so SGT midnight cannot slip a day in UTC/LA).
 */
export function toPickerDate(d: Pick<CalendarDate, 'year' | 'month' | 'day'>): Date {
  return new Date(d.year, d.month - 1, d.day);
}

/** `yyyy-MM-dd` ↔ CalendarDate, for URLs and form fields that carry ISO days. */
export function parseIsoDay(value: string | null | undefined): CalendarDate | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!m) return undefined;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (month < 1 || month > 12 || day < 1) return undefined;
  const d = new CalendarDate(year, month, 1);
  return day <= d.calendar.getDaysInMonth(d) ? new CalendarDate(year, month, day) : undefined;
}

export function toIsoDay(d: CalendarDate): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

/** A zinc wire day (dd-MM-yyyy) as a CalendarDate; malformed or impossible days are "no date". */
export function parseZincDay(raw: string | null | undefined): CalendarDate | undefined {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(raw ?? '');
  return m ? parseIsoDay(`${m[3]}-${m[2]}-${m[1]}`) : undefined;
}

/** A `yyyy-MM-ddTHH:mm` field value ("" = not set) split into its day and its `HH:mm` time. */
export function splitDateTime(value: string | null | undefined): { day?: CalendarDate; time: string } {
  const [day, time = ''] = (value ?? '').split('T');
  return { day: parseIsoDay(day), time: /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : '' };
}

/** The inverse of splitDateTime: "" until a day is chosen; a missing time reads as midnight. */
export function joinDateTime(day: CalendarDate | undefined, time: string): string {
  return day ? `${toIsoDay(day)}T${/^\d{2}:\d{2}$/.test(time) ? time : '00:00'}` : '';
}

export type DayRange = { from?: CalendarDate; to?: CalendarDate };

/**
 * What a click on `day` does to a range being picked (BunnyBooker's range calendar):
 * the first click starts a new range; the second ends it (an earlier day swaps the ends,
 * the same day makes a one-day range); a click on a finished range starts over.
 */
export function nextRange(current: DayRange, day: CalendarDate): DayRange {
  const { from, to } = current;
  if (!from || to) return { from: day };
  return day.compare(from) < 0 ? { from: day, to: from } : { from, to: day };
}

/** A range is done once both ends are set. */
export function isCompleteRange(range: DayRange): range is { from: CalendarDate; to: CalendarDate } {
  return Boolean(range.from && range.to);
}
