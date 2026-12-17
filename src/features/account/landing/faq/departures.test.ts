import { describe, expect, it } from 'vitest';
import { timetable } from '../timetable';
import { axisHours, dayRails, railPercent, toMinutes } from './departures';

describe('toMinutes', () => {
  it.each([
    ['12:00 AM', 0],
    ['5:00 AM', 300],
    ['12:30 PM', 12 * 60 + 30],
    ['11:45 PM', 23 * 60 + 45],
  ])('reads %s as %i minutes', (label, minutes) => {
    // arrange / act
    const got = toMinutes(label);
    // assert
    expect(got).toBe(minutes);
  });

  it('refuses a time it cannot read, so bad data is loud', () => {
    // arrange
    const bad = '25:99';
    // act
    const read = () => toMinutes(bad);
    // assert
    expect(read).toThrow(/Unreadable/);
  });
});

describe('dayRails', () => {
  it('counts the departures per direction (blank padding is not a departure)', () => {
    // arrange
    const rows = [
      { w2j: '8:30 AM', j2w: '5:00 AM' },
      { w2j: '', j2w: '6:00 AM' },
    ];
    // act
    const rails = dayRails(rows);
    // assert
    expect(rails.sgToJb.count).toBe(1);
    expect(rails.jbToSg.count).toBe(2);
  });

  it('matches the FAQ table: 13 from Woodlands, 18 from JB Sentral, first and last times', () => {
    // arrange
    const rails = dayRails(timetable);
    // act
    const summary = {
      sg: [rails.sgToJb.count, rails.sgToJb.first, rails.sgToJb.last],
      jb: [rails.jbToSg.count, rails.jbToSg.first, rails.jbToSg.last],
    };
    // assert
    expect(summary).toEqual({
      sg: [13, 8 * 60 + 30, 23 * 60 + 45],
      jb: [18, 5 * 60, 22 * 60 + 45],
    });
  });

  it('draws one shared window in whole hours that holds every departure', () => {
    // arrange
    const rails = dayRails(timetable);
    // act
    const all = [...rails.sgToJb.minutes, ...rails.jbToSg.minutes];
    // assert
    expect(rails.from % 60).toBe(0);
    expect(rails.to % 60).toBe(0);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(rails.from);
    expect(Math.max(...all)).toBeLessThanOrEqual(rails.to);
  });

  it('sorts departures even when the source rows are out of order', () => {
    // arrange
    const rows = [
      { w2j: '9:00 PM', j2w: '' },
      { w2j: '8:00 AM', j2w: '' },
    ];
    // act
    const rails = dayRails(rows);
    // assert
    expect(rails.sgToJb.minutes).toEqual([8 * 60, 21 * 60]);
  });
});

describe('railPercent / axisHours', () => {
  it('maps the window ends to 0 and 100', () => {
    // arrange
    const [from, to] = [300, 1440];
    // act
    const ends = [railPercent(from, from, to), railPercent(to, from, to)];
    // assert
    expect(ends).toEqual([0, 100]);
  });

  it('labels every 6 hours inside the window', () => {
    // arrange
    const [from, to] = [300, 1440];
    // act
    const hours = axisHours(from, to);
    // assert
    expect(hours).toEqual([360, 720, 1080, 1440]);
  });
});
