import { describe, expect, it } from 'vitest';
import { canonicalScheduleQuery, parseQueryDate, purchaseHref, schedulesHref } from './query';

// 2027-03-10 12:00 SGT
const NOW = new Date('2027-03-10T04:00:00Z');

describe('parseQueryDate', () => {
  it('parses dd-MM-yyyy', () => {
    expect(parseQueryDate('11-03-2027')?.toString()).toBe('2027-03-11');
  });
  it('rejects other formats and impossible dates', () => {
    expect(parseQueryDate('2027-03-11')).toBeNull();
    expect(parseQueryDate('31-02-2027')).toBeNull();
    expect(parseQueryDate('')).toBeNull();
    expect(parseQueryDate(null)).toBeNull();
  });
});

describe('canonicalScheduleQuery', () => {
  it('keeps a valid future query', () => {
    expect(canonicalScheduleQuery('11-03-2027', 'JToW', NOW)).toBeNull();
  });
  it('keeps today', () => {
    expect(canonicalScheduleQuery('10-03-2027', 'WToJ', NOW)).toBeNull();
  });
  it('defaults a missing date to SGT today and missing direction to WToJ (argon)', () => {
    expect(canonicalScheduleQuery(null, null, NOW)).toEqual({ date: '10-03-2027', direction: 'WToJ' });
  });
  it('snaps a past date to today and keeps the direction (argon)', () => {
    expect(canonicalScheduleQuery('01-03-2027', 'JToW', NOW)).toEqual({ date: '10-03-2027', direction: 'JToW' });
  });
  it('repairs a garbage date or direction', () => {
    expect(canonicalScheduleQuery('banana', 'JToW', NOW)).toEqual({ date: '10-03-2027', direction: 'JToW' });
    expect(canonicalScheduleQuery('11-03-2027', 'sideways', NOW)).toEqual({ date: '11-03-2027', direction: 'WToJ' });
  });
  it('uses the Singapore day, not UTC (16:30 UTC is already tomorrow in SGT)', () => {
    expect(canonicalScheduleQuery(null, 'WToJ', new Date('2027-03-10T16:30:00Z'))).toEqual({
      date: '11-03-2027',
      direction: 'WToJ',
    });
  });
});

describe('hrefs', () => {
  it('builds schedule and purchase links', () => {
    expect(schedulesHref('11-03-2027', 'JToW')).toBe('/schedules?date=11-03-2027&direction=JToW');
    expect(purchaseHref('11-03-2027', 'JToW', '08:30:00', 'u1')).toBe(
      '/bookings/purchase?date=11-03-2027&direction=JToW&time=08%3A30%3A00&userId=u1',
    );
  });
});
