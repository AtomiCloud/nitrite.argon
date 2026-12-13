import type { CalendarDate } from '@internationalized/date';

/** Days shown as quick chips before the calendar button (two weeks). */
export const STRIP_DAYS = 14;

export interface StripDay {
  date: CalendarDate;
  offset: number;
}

/** Today (SGT) + the next STRIP_DAYS-1 days; the selected day is appended if it is further out. */
export function stripDays(today: CalendarDate, selected: CalendarDate): StripDay[] {
  const days: StripDay[] = Array.from({ length: STRIP_DAYS }, (_, i) => ({ date: today.add({ days: i }), offset: i }));
  const last = days[days.length - 1].date;
  if (selected.compare(last) > 0) {
    days.push({ date: selected, offset: selected.compare(today) });
  }
  return days;
}
