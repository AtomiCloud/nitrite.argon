import type { CalendarDate } from '@internationalized/date';
import { parseZincDate, singaporeToday, toZincDate } from '@/lib/time/singapore';

export type Direction = 'WToJ' | 'JToW';
export const DIRECTIONS: readonly Direction[] = ['WToJ', 'JToW'];
export const DEFAULT_DIRECTION: Direction = 'WToJ';

export function isDirection(v: unknown): v is Direction {
  return v === 'WToJ' || v === 'JToW';
}

/** Strict dd-MM-yyyy (zinc's wire format) → CalendarDate, or null. */
export function parseQueryDate(value: string | null | undefined): CalendarDate | null {
  if (!value || !/^\d{2}-\d{2}-\d{4}$/.test(value)) return null;
  try {
    const d = parseZincDate(value);
    return toZincDate(d) === value ? d : null; // rejects 31-02-2027 etc.
  } catch {
    return null;
  }
}

/**
 * Normalise /schedules?date&direction. Returns the canonical query when the
 * page must redirect (missing/invalid/past date, missing/invalid direction),
 * else null. Matches argon's load: default today (SGT) + WToJ, and a past
 * date snaps to today.
 */
export function canonicalScheduleQuery(
  date: string | null | undefined,
  direction: string | null | undefined,
  now: Date = new Date(),
): { date: string; direction: Direction } | null {
  const today = singaporeToday(now);
  const parsed = parseQueryDate(date);
  const dir = isDirection(direction) ? direction : DEFAULT_DIRECTION;
  const d = parsed == null || parsed.compare(today) < 0 ? today : parsed;
  const canonical = { date: toZincDate(d), direction: dir };
  return canonical.date === date && canonical.direction === direction ? null : canonical;
}

export function schedulesHref(date: string, direction: Direction): string {
  return `/schedules?${new URLSearchParams({ date, direction })}`;
}

export function purchaseHref(date: string, direction: Direction, time: string, userId: string): string {
  return `/bookings/purchase?${new URLSearchParams({ date, direction, time, userId })}`;
}
