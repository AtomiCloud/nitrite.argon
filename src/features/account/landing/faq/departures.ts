import { timetable } from '../timetable';

/** "8:30 AM" / "12:45 PM" -> minutes since midnight. Throws on anything else, so bad data fails loudly. */
export function toMinutes(label: string): number {
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(label.trim());
  if (!m) throw new Error(`Unreadable departure time: ${label}`);
  const hour = Number(m[1]) % 12;
  return (hour + (m[3] === 'PM' ? 12 : 0)) * 60 + Number(m[2]);
}

export type DirectionRail = {
  /** departures in this direction */
  count: number;
  first: number;
  last: number;
  /** every departure, minutes since midnight, ascending */
  minutes: number[];
};

export type DayRails = {
  sgToJb: DirectionRail;
  jbToSg: DirectionRail;
};

function rail(labels: string[]): DirectionRail {
  const minutes = labels
    .filter(Boolean)
    .map(toMinutes)
    .sort((a, b) => a - b);
  return { count: minutes.length, first: minutes[0], last: minutes[minutes.length - 1], minutes };
}

/** The timetable's departures, one sorted list per direction. */
export function dayRails(rows: { w2j: string; j2w: string }[] = timetable): DayRails {
  return { sgToJb: rail(rows.map(r => r.w2j)), jbToSg: rail(rows.map(r => r.j2w)) };
}
