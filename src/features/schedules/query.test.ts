import { describe, expect, it } from 'vitest';
import { canonicalScheduleQuery, parseQueryDate, purchaseHref, schedulesHref } from './query';

// 2027-03-10 12:00 SGT
const NOW = new Date('2027-03-10T04:00:00Z');

describe('parseQueryDate', () => {
  it('parses dd-MM-yyyy', () => {
    // Arrange
    const date = '11-03-2027';
    // Act
    const parsed = parseQueryDate(date)?.toString();
    // Assert
    expect(parsed).toBe('2027-03-11');
  });
  it('rejects other formats and impossible dates', () => {
    // Arrange: inputs are inline
    // Act
    const iso = parseQueryDate('2027-03-11');
    const impossible = parseQueryDate('31-02-2027');
    const blank = parseQueryDate('');
    const missing = parseQueryDate(null);
    // Assert
    expect(iso).toBeNull();
    expect(impossible).toBeNull();
    expect(blank).toBeNull();
    expect(missing).toBeNull();
  });
});

describe('canonicalScheduleQuery', () => {
  it('keeps a valid future query', () => {
    // Arrange: inputs are inline
    // Act
    const canonical = canonicalScheduleQuery('11-03-2027', 'JToW', NOW);
    // Assert
    expect(canonical).toBeNull();
  });
  it('keeps today', () => {
    // Arrange: inputs are inline
    // Act
    const canonical = canonicalScheduleQuery('10-03-2027', 'WToJ', NOW);
    // Assert
    expect(canonical).toBeNull();
  });
  it('defaults a missing date to SGT today and missing direction to WToJ (argon)', () => {
    // Arrange: inputs are inline
    // Act
    const canonical = canonicalScheduleQuery(null, null, NOW);
    // Assert
    expect(canonical).toEqual({ date: '10-03-2027', direction: 'WToJ' });
  });
  it('snaps a past date to today and keeps the direction (argon)', () => {
    // Arrange: inputs are inline
    // Act
    const canonical = canonicalScheduleQuery('01-03-2027', 'JToW', NOW);
    // Assert
    expect(canonical).toEqual({ date: '10-03-2027', direction: 'JToW' });
  });
  it('repairs a garbage date or direction', () => {
    // Arrange: inputs are inline
    // Act
    const garbageDate = canonicalScheduleQuery('banana', 'JToW', NOW);
    const garbageDirection = canonicalScheduleQuery('11-03-2027', 'sideways', NOW);
    // Assert
    expect(garbageDate).toEqual({ date: '10-03-2027', direction: 'JToW' });
    expect(garbageDirection).toEqual({ date: '11-03-2027', direction: 'WToJ' });
  });
  it('uses the Singapore day, not UTC (16:30 UTC is already tomorrow in SGT)', () => {
    // Arrange: inputs are inline
    // Act
    const canonical = canonicalScheduleQuery(null, 'WToJ', new Date('2027-03-10T16:30:00Z'));
    // Assert
    expect(canonical).toEqual({
      date: '11-03-2027',
      direction: 'WToJ',
    });
  });
});

describe('hrefs', () => {
  it('builds schedule and purchase links', () => {
    // Arrange: inputs are inline
    // Act
    const schedules = schedulesHref('11-03-2027', 'JToW');
    const purchase = purchaseHref('11-03-2027', 'JToW', '08:30:00', 'u1');
    // Assert
    expect(schedules).toBe('/schedules?date=11-03-2027&direction=JToW');
    expect(purchase).toBe('/bookings/purchase?date=11-03-2027&direction=JToW&time=08%3A30%3A00&userId=u1');
  });
});
