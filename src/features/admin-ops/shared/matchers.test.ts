import { describe, expect, it } from 'vitest';
import {
  buildMatchers,
  emptyMatchers,
  fromZincDate,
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
    expect(toZincDate(new Date(2026, 0, 5))).toBe('05-01-2026');
    expect(fromZincDate('05-01-2026')).toEqual(new Date(2026, 0, 5));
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
      effectiveDate: new Date(2026, 5, 1),
      effectiveTime: '10:00:00',
      expiryDate: new Date(2026, 5, 1),
      expiryTime: '10:00:00',
    };
    expect(validateMatchers(base)).toEqual(['windowOrder']);
    expect(validateMatchers({ ...base, expiryTime: '10:30:00' })).toEqual([]);
  });

  it('round trips a seed through the draft', () => {
    const effectiveAt = toIso(new Date(2026, 5, 1), '08:30:00');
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
    const parts = isoToParts(new Date(2026, 5, 1, 9, 45, 30).toISOString());
    expect(parts?.time).toBe('09:45:00');
    expect(isoToParts('nope')).toBeUndefined();
  });
});
