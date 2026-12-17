import { describe, expect, it } from 'vitest';
import { clock, EXAMPLE_DEPARTURE_MIN, gateMarkerPercent, GATE_CLOSE_MIN, rideTimeline } from './ride-model';

describe('rideTimeline', () => {
  it('lays out the 9.45 example: queue 9.15, gates 9.25, depart 9.45, arrive 9.50', () => {
    // arrange
    const departs = EXAMPLE_DEPARTURE_MIN;
    // act
    const r = rideTimeline(departs);
    // assert
    expect(r).toEqual({ queueBy: 9 * 60 + 15, gatesClose: 9 * 60 + 25, departs: 9 * 60 + 45, arrives: 9 * 60 + 50 });
  });

  it('moves every stop with the departure time', () => {
    // arrange
    const departs = 14 * 60;
    // act
    const r = rideTimeline(departs);
    // assert
    expect(r.queueBy).toBe(departs - 30);
    expect(r.gatesClose).toBe(departs - 20);
    expect(r.arrives).toBe(departs + 5);
  });
});

describe('gateMarkerPercent', () => {
  it('puts the longest closing time at the far end of the rail', () => {
    // arrange
    const minutes = GATE_CLOSE_MIN.sgToJb;
    // act
    const at = gateMarkerPercent(minutes);
    // assert
    expect(at).toBe(0);
  });

  it('draws 10 minutes half as far from the train as 20', () => {
    // arrange
    const minutes = GATE_CLOSE_MIN.jbToSg;
    // act
    const at = gateMarkerPercent(minutes);
    // assert
    expect(at).toBe(50);
  });

  it('keeps the marker on the rail for out-of-range input', () => {
    // arrange / act
    const tooLong = gateMarkerPercent(99);
    const negative = gateMarkerPercent(-5);
    // assert
    expect(tooLong).toBe(0);
    expect(negative).toBe(100);
  });
});

describe('clock', () => {
  it('formats minutes since midnight as a 12-hour clock', () => {
    // arrange
    const minutes = 9 * 60 + 15;
    // act
    const label = clock(minutes, 'en');
    // assert
    expect(label.replace(/\s/g, ' ')).toBe('9:15 AM');
  });

  it('formats the afternoon too', () => {
    // arrange
    const minutes = 23 * 60 + 45;
    // act
    const label = clock(minutes, 'en');
    // assert
    expect(label.replace(/\s/g, ' ')).toBe('11:45 PM');
  });
});

describe('clock in every language', () => {
  it.each([
    ['en', /9:15/],
    ['ms', /9:15/],
    ['zh', /9:15/],
  ])('%s shows 12-hour time with a day-part marker (never 24-hour)', (locale, hour) => {
    // arrange
    const afternoon = 15 * 60 + 15;
    // act
    const morning = clock(9 * 60 + 15, locale);
    const later = clock(afternoon, locale);
    // assert
    expect(morning).toMatch(hour);
    expect(morning).not.toMatch(/09:15/);
    expect(later).toMatch(/3:15/);
    expect(later).not.toMatch(/15:15/);
  });
});
