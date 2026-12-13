/**
 * The KTMB Shuttle Tebrau timetable shown in the landing FAQ. Hard-coded, as
 * in argon (the live timetable is zinc's `vTimingDetail`, used on /schedules).
 * argon printed "12:30 AM" for the fourth Woodlands departure, between 11:00 AM
 * and 1:45 PM: an obvious typo, shown here as 12:30 PM.
 * Woodlands has 13 departures, JB Sentral 18; shorter columns are padded blank.
 */
export const timetable: { w2j: string; j2w: string }[] = [
  { w2j: '8:30 AM', j2w: '5:00 AM' },
  { w2j: '9:25 AM', j2w: '5:30 AM' },
  { w2j: '11:00 AM', j2w: '6:00 AM' },
  { w2j: '12:30 PM', j2w: '6:30 AM' },
  { w2j: '1:45 PM', j2w: '7:00 AM' },
  { w2j: '3:00 PM', j2w: '7:30 AM' },
  { w2j: '4:15 PM', j2w: '8:45 AM' },
  { w2j: '5:30 PM', j2w: '10:00 AM' },
  { w2j: '6:45 PM', j2w: '11:30 AM' },
  { w2j: '8:00 PM', j2w: '12:45 PM' },
  { w2j: '9:15 PM', j2w: '2:00 PM' },
  { w2j: '10:30 PM', j2w: '3:15 PM' },
  { w2j: '11:45 PM', j2w: '4:30 PM' },
  { w2j: '', j2w: '5:45 PM' },
  { w2j: '', j2w: '7:00 PM' },
  { w2j: '', j2w: '8:15 PM' },
  { w2j: '', j2w: '9:30 PM' },
  { w2j: '', j2w: '10:45 PM' },
];
