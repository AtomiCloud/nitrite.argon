import { CalendarDate } from '@internationalized/date';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildMatchers,
  emptyMatchers,
  fromZincDate,
  parseClock,
  isoToParts,
  seedMatchers,
  toIso,
  toZincDate,
  validateMatchers,
} from './matchers';

describe('slot matchers', () => {
  it('builds nothing when every matcher is off', () => {
    expect(buildMatchers(emptyMatchers())).toEqual({
      matchDate: null,
      matchTime: null,
      matchDayOfWeek: null,
      matchDirection: null,
      lead: null,
      effectiveAt: null,
      expiresAt: null,
    });
    expect(validateMatchers(emptyMatchers())).toEqual([]);
  });

  it('formats dates as dd-MM-yyyy and parses them back', () => {
    expect(toZincDate(new CalendarDate(2026, 1, 5))).toBe('05-01-2026');
    expect(fromZincDate('05-01-2026')).toEqual(new CalendarDate(2026, 1, 5));
    expect(fromZincDate('')).toBeUndefined();
    expect(fromZincDate('garbage')).toBeUndefined();
  });

  it('requires a value for each enabled matcher', () => {
    const errs = validateMatchers({
      ...emptyMatchers(),
      useDate: true,
      useTime: true,
      useDay: true,
      useDirection: true,
      useLead: true,
      useEffective: true,
      useExpiry: true,
    });
    expect(errs).toEqual([
      'dateMissing',
      'timeMissing',
      'dayMissing',
      'directionMissing',
      'leadMissing',
      'effectiveMissing',
      'expiryMissing',
    ]);
  });

  it('rejects a window that does not start strictly before it ends', () => {
    const base = {
      ...emptyMatchers(),
      useEffective: true,
      useExpiry: true,
      effectiveDate: new CalendarDate(2026, 6, 1),
      effectiveTime: '10:00:00',
      expiryDate: new CalendarDate(2026, 6, 1),
      expiryTime: '10:00:00',
    };
    expect(validateMatchers(base)).toEqual(['windowOrder']);
    expect(validateMatchers({ ...base, expiryTime: '10:30:00' })).toEqual([]);
  });

  it('round trips a seed through the draft', () => {
    const effectiveAt = toIso(new CalendarDate(2026, 6, 1), '08:30:00');
    const draft = seedMatchers({
      matchDate: '02-06-2026',
      matchTime: '07:00:00',
      matchDayOfWeek: 'Friday',
      matchDirection: 'JToW',
      lead: 24,
      effectiveAt,
      expiresAt: null,
    });
    expect(draft.useExpiry).toBe(false);
    expect(buildMatchers(draft)).toEqual({
      matchDate: '02-06-2026',
      matchTime: '07:00:00',
      matchDayOfWeek: 'Friday',
      matchDirection: 'JToW',
      lead: 24,
      effectiveAt,
      expiresAt: null,
    });
  });

  it('drops seconds when seeding an instant', () => {
    // Arrange: 09:45:30 Singapore wall-clock
    const iso = '2026-06-01T01:45:30.000Z';
    // Act
    const parts = isoToParts(iso);
    // Assert
    expect(parts?.time).toBe('09:45:00');
    expect(isoToParts('nope')).toBeUndefined();
  });
});

describe('policy zone (Asia/Singapore), independent of the runtime zone', () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  it.each(['UTC', 'America/Los_Angeles', 'Asia/Singapore', 'Pacific/Kiritimati'])(
    'toIso reads the picked day and time as Singapore wall-clock under TZ=%s',
    tz => {
      // Arrange
      process.env.TZ = tz;
      const day = new CalendarDate(2026, 6, 1); // a PlainDate: no zone, so no runtime-zone drift
      // Act
      const iso = toIso(day, '08:30:00');
      // Assert
      expect(iso).toBe('2026-06-01T00:30:00.000Z');
    },
  );

  it.each(['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati'])(
    'isoToParts shows the Singapore day and time under TZ=%s, across the UTC date line',
    tz => {
      // Arrange: 00:30 Singapore on 2 June is still 1 June in UTC and Los Angeles
      process.env.TZ = tz;
      // Act
      const parts = isoToParts('2026-06-01T16:30:00.000Z');
      // Assert
      expect(parts?.time).toBe('00:30:00');
      expect(parts?.date.toString()).toBe('2026-06-02');
    },
  );
});

describe('fromZincDate validity', () => {
  it('rejects a day that does not exist', () => {
    // Arrange
    const zinc = '31-02-2027';
    // Act
    const d = fromZincDate(zinc);
    // Assert
    expect(d).toBeUndefined();
  });
});

describe('malformed wire and draft values (ARGON-N02)', () => {
  it.each([
    '1-2-2027',
    '01-02-27',
    '01-02-2027-09',
    '31-02-2027',
    '00-01-2027',
    '01-13-2027',
    'aa-bb-cccc',
    ' 01-02-2027',
  ])('fromZincDate rejects %j', zinc => {
    // Arrange: the table row
    // Act
    const d = fromZincDate(zinc);
    // Assert
    expect(d).toBeUndefined();
  });

  it('fromZincDate accepts a real date and a leap day', () => {
    // Arrange
    const real = '28-02-2027';
    const leap = '29-02-2028';
    // Act
    const a = fromZincDate(real);
    const b = fromZincDate(leap);
    // Assert
    expect(a?.toString()).toBe('2027-02-28');
    expect(b?.toString()).toBe('2028-02-29');
  });

  it.each(['9:30', '09:30:', '24:00', '12:60', '12:30:60', 'noon', '09-30', '09:30:00:00'])(
    'parseClock rejects %j',
    time => {
      // Arrange: the table row
      // Act
      const c = parseClock(time);
      // Assert
      expect(c).toBeNull();
    },
  );

  it('parseClock accepts HH:mm and HH:mm:ss', () => {
    // Arrange + Act
    const a = parseClock('09:30');
    const b = parseClock('23:59:59');
    // Assert
    expect(a).toEqual({ h: 9, m: 30, s: 0 });
    expect(b).toEqual({ h: 23, m: 59, s: 59 });
  });

  it('toIso throws on a malformed time instead of defaulting to midnight', () => {
    // Arrange
    const day = new CalendarDate(2026, 6, 1);
    // Act
    const run = () => toIso(day, '25:99:xx');
    // Assert
    expect(run).toThrow(RangeError);
  });

  it('validateMatchers flags a malformed time and does not throw', () => {
    // Arrange
    const draft = {
      ...emptyMatchers(),
      useEffective: true,
      effectiveDate: new CalendarDate(2026, 6, 1),
      effectiveTime: '99:99:99',
    };
    // Act
    const errs = validateMatchers(draft);
    // Assert
    expect(errs).toEqual(['timeInvalid']);
  });

  it('seeding a malformed date keeps the condition on so the admin must fix it', () => {
    // Arrange
    const seed = { matchDate: '31-02-2027' };
    // Act
    const draft = seedMatchers(seed);
    // Assert
    expect(draft.useDate).toBe(true);
    expect(validateMatchers(draft)).toContain('dateMissing');
  });
});
