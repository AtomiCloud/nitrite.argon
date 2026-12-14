import { describe, expect, it } from 'vitest';
import { timetable } from './timetable';

const parse = (s: string) => {
  const m = s.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
  if (!m) throw new Error(`bad time ${s}`);
  return ((Number(m[1]) % 12) + (m[3] === 'PM' ? 12 : 0)) * 60 + Number(m[2]);
};

describe('landing timetable', () => {
  it("has argon's 18 rows: 13 Woodlands and 18 JB departures", () => {
    // Arrange: the module-level `timetable` constant is the subject
    // Act
    const woodlands = timetable.filter(r => r.w2j).length;
    const jb = timetable.filter(r => r.j2w).length;
    // Assert
    expect(timetable).toHaveLength(18);
    expect(woodlands).toBe(13);
    expect(jb).toBe(18);
  });

  it.each(['w2j', 'j2w'] as const)('%s is in chronological order', key => {
    // Arrange: the table row is the arrangement
    // Act
    const mins = timetable
      .map(r => r[key])
      .filter(Boolean)
      .map(parse);
    // Assert
    expect(mins).toEqual([...mins].sort((a, b) => a - b));
  });

  it('only pads blanks at the end of a column', () => {
    // Arrange: the module-level `timetable` constant is the subject
    // Act
    const w = timetable.map(r => r.w2j);
    // Assert
    expect(w.indexOf('')).toBe(w.filter(Boolean).length);
  });
});
