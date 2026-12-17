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
  /** the drawn window, whole hours, minutes since midnight */
  from: number;
  to: number;
};

function rail(labels: string[]): DirectionRail {
  const minutes = labels
    .filter(Boolean)
    .map(toMinutes)
    .sort((a, b) => a - b);
  return { count: minutes.length, first: minutes[0], last: minutes[minutes.length - 1], minutes };
}

/** The timetable as two day rails on one shared time axis (so the two directions line up). */
export function dayRails(rows: { w2j: string; j2w: string }[] = timetable): DayRails {
  const sgToJb = rail(rows.map(r => r.w2j));
  const jbToSg = rail(rows.map(r => r.j2w));
  const from = Math.floor(Math.min(sgToJb.first, jbToSg.first) / 60) * 60;
  const to = Math.ceil(Math.max(sgToJb.last, jbToSg.last) / 60) * 60;
  return { sgToJb, jbToSg, from, to };
}

/** x position (0..100) of a time on the rail */
export function railPercent(minutes: number, from: number, to: number): number {
  return ((minutes - from) / (to - from)) * 100;
}

/** Axis labels: every 6 hours that fall inside the window. */
export function axisHours(from: number, to: number, step = 6 * 60): number[] {
  const out: number[] = [];
  for (let m = Math.ceil(from / step) * step; m <= to; m += step) out.push(m);
  return out;
}
