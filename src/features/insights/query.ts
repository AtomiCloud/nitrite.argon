import { CalendarDate } from '@internationalized/date';
import { singaporeToday, toZincDate } from '@/lib/time/singapore';

export function validDay(value: string | null): string | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value ?? '');
  if (!match) return null;
  const [, d, m, y] = match;
  if (+y < 1 || +y > 9999 || +m < 1 || +m > 12 || +d < 1 || +d > 31) return null;
  const date = new CalendarDate(+y, +m, +d);
  return toZincDate(date) === value ? value : null;
}
export function dayIso(wire: string): string {
  return wire.split('-').reverse().join('-');
}
export function isoDay(iso: string): string {
  return iso.split('-').reverse().join('-');
}
export function wireMonth(wire: string): string {
  return wire.slice(3);
}
export function defaultRange(months = 6) {
  const today = singaporeToday();
  return { from: toZincDate(today.subtract({ months })), to: toZincDate(today) };
}
export function readRange(from: string | null, to: string | null, defaults = defaultRange()) {
  const start = validDay(from) ?? defaults.from;
  const end = validDay(to) ?? defaults.to;
  return dayIso(start) <= dayIso(end) ? { from: start, to: end } : defaults;
}
export function monthIso(month: string): string {
  const [m, y] = month.split('-');
  return `${y}-${m}`;
}
export function isoMonth(month: string): string {
  const [y, m] = month.split('-');
  return `${m}-${y}`;
}
export function monthDay(month: string, last = false): string {
  const [m, y] = month.split('-').map(Number);
  const day = last ? new CalendarDate(y, m, 1).add({ months: 1 }).subtract({ days: 1 }).day : 1;
  return `${String(day).padStart(2, '0')}-${String(m).padStart(2, '0')}-${y}`;
}
