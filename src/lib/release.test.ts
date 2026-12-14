import { describe, expect, it } from 'vitest';
import type { SchedulePrincipalRes } from '@/lib/api/core/data-contracts';
import {
  dateSpan,
  detailSchedule,
  indexSchedule,
  isAwaitingRelease,
  isDirectionAwaitingRelease,
  shouldLabelBooking,
} from './release';

const row = (over: Partial<SchedulePrincipalRes> = {}): SchedulePrincipalRes => ({
  date: '10-12-2026',
  confirmed: true,
  jToWExcluded: [],
  wToJExcluded: [],
  ...over,
});

describe('isAwaitingRelease', () => {
  it('is awaiting when the date has no schedule row', () => {
    // Arrange: inputs are inline
    // Act
    const awaiting = isAwaitingRelease({}, '10-12-2026', '08:00:00', 'WToJ');
    // Assert
    expect(awaiting).toBe(true);
  });

  it('is released when the date has a row that does not exclude the time', () => {
    // Arrange
    const s = indexSchedule([row()]);
    // Act
    const wToJ = isAwaitingRelease(s, '10-12-2026', '08:00:00', 'WToJ');
    const jToW = isAwaitingRelease(s, '10-12-2026', '08:00:00', 'JToW');
    // Assert
    expect(wToJ).toBe(false);
    expect(jToW).toBe(false);
  });

  it('is awaiting when the time is excluded for its direction only', () => {
    // Arrange
    const s = indexSchedule([row({ wToJExcluded: ['08:00:00'], jToWExcluded: ['09:00:00'] })]);
    // Act
    const wToJAt08 = isAwaitingRelease(s, '10-12-2026', '08:00:00', 'WToJ');
    const jToWAt08 = isAwaitingRelease(s, '10-12-2026', '08:00:00', 'JToW');
    const jToWAt09 = isAwaitingRelease(s, '10-12-2026', '09:00:00', 'JToW');
    // Assert
    expect(wToJAt08).toBe(true);
    expect(jToWAt08).toBe(false);
    expect(jToWAt09).toBe(true);
  });

  it('treats a not-yet-released month (every time excluded) as awaiting', () => {
    // Arrange
    const times = ['07:00:00', '08:00:00'];
    const s = indexSchedule([row({ wToJExcluded: times, jToWExcluded: times })]);
    // Act
    const wToJAt07 = isAwaitingRelease(s, '10-12-2026', '07:00:00', 'WToJ');
    const jToWAt08 = isAwaitingRelease(s, '10-12-2026', '08:00:00', 'JToW');
    // Assert
    expect(wToJAt07).toBe(true);
    expect(jToWAt08).toBe(true);
  });

  it('tolerates null excluded lists', () => {
    // Arrange
    const s = indexSchedule([row({ wToJExcluded: null, jToWExcluded: null })]);
    // Act
    const awaiting = isAwaitingRelease(s, '10-12-2026', '08:00:00', 'WToJ');
    // Assert
    expect(awaiting).toBe(false);
  });
});

describe('indexSchedule', () => {
  it('keys rows by date and skips rows without one', () => {
    // Arrange: inputs are inline
    // Act
    const s = indexSchedule([row(), row({ date: null }), row({ date: '11-12-2026' })]);
    const fromNull = indexSchedule(null);
    // Assert
    expect(Object.keys(s).sort()).toEqual(['10-12-2026', '11-12-2026']);
    expect(fromNull).toEqual({});
  });
});

describe('detailSchedule', () => {
  it('indexes a confirmed detail-endpoint row by its date', () => {
    // Arrange: inputs are inline
    // Act
    const s = detailSchedule(row());
    // Assert
    expect(s).toEqual({ '10-12-2026': row() });
  });

  it("drops zinc's synthesized unconfirmed row for unreleased dates", () => {
    // Arrange: inputs are inline
    // GET /Schedule/{Date} answers {confirmed:false, excluded:[]} when no row exists.
    // Act
    const unconfirmed = detailSchedule(row({ confirmed: false, jToWExcluded: [], wToJExcluded: [] }));
    const fromNull = detailSchedule(null);
    // Assert
    expect(unconfirmed).toEqual({});
    expect(fromNull).toEqual({});
  });

  it('drops a row without a date', () => {
    // Arrange: inputs are inline
    // Act
    const s = detailSchedule(row({ date: null }));
    // Assert
    expect(s).toEqual({});
  });
});

describe('isDirectionAwaitingRelease', () => {
  const timings = ['07:00:00', '08:00:00'];

  it('is awaiting when the date has no schedule row', () => {
    // Arrange: inputs are inline
    // Act
    const awaiting = isDirectionAwaitingRelease({}, '10-12-2026', 'WToJ', timings);
    // Assert
    expect(awaiting).toBe(true);
  });

  it('is released when any timing is still included for the direction', () => {
    // Arrange
    const s = indexSchedule([row({ wToJExcluded: ['07:00:00'] })]);
    // Act
    const wToJ = isDirectionAwaitingRelease(s, '10-12-2026', 'WToJ', timings);
    const jToW = isDirectionAwaitingRelease(s, '10-12-2026', 'JToW', timings);
    // Assert
    expect(wToJ).toBe(false);
    expect(jToW).toBe(false);
  });

  it('is awaiting when every timing is excluded (not-yet-released month)', () => {
    // Arrange
    const s = indexSchedule([row({ wToJExcluded: timings })]);
    // Act
    const wToJ = isDirectionAwaitingRelease(s, '10-12-2026', 'WToJ', timings);
    const jToW = isDirectionAwaitingRelease(s, '10-12-2026', 'JToW', timings);
    // Assert
    expect(wToJ).toBe(true);
    expect(jToW).toBe(false);
  });

  it('is not awaiting when there are no timings to exclude', () => {
    // Arrange
    const s = indexSchedule([row()]);
    // Act
    const awaiting = isDirectionAwaitingRelease(s, '10-12-2026', 'WToJ', []);
    // Assert
    expect(awaiting).toBe(false);
  });
});

describe('shouldLabelBooking', () => {
  const booking = { date: '10-12-2026', time: '08:00:00', direction: 'WToJ' };

  it('labels Pending bookings that are awaiting release', () => {
    // Arrange: inputs are inline
    // Act
    const labelled = shouldLabelBooking({ ...booking, status: 'Pending' }, {});
    // Assert
    expect(labelled).toBe(true);
  });

  it('never labels non-Pending bookings', () => {
    // Arrange
    const statuses = ['Buying', 'Completed', 'Cancelled', 'Refunded', 'Terminated'];
    // Act
    const labelled = statuses.map(status => shouldLabelBooking({ ...booking, status }, {}));
    // Assert
    for (const result of labelled) expect(result).toBe(false);
  });

  it('does not label a Pending booking whose trip is released', () => {
    // Arrange
    const s = indexSchedule([row()]);
    // Act
    const labelled = shouldLabelBooking({ ...booking, status: 'Pending' }, s);
    // Assert
    expect(labelled).toBe(false);
  });
});

describe('dateSpan', () => {
  it('returns the min and max dates across months and years', () => {
    // Arrange: inputs are inline
    // Act
    const span = dateSpan(['05-01-2027', '28-12-2026', '10-12-2026']);
    // Assert
    expect(span).toEqual({ from: '10-12-2026', to: '05-01-2027' });
  });

  it('handles a single date and an empty list', () => {
    // Arrange: inputs are inline
    // Act
    const single = dateSpan(['10-12-2026']);
    const none = dateSpan([]);
    // Assert
    expect(single).toEqual({ from: '10-12-2026', to: '10-12-2026' });
    expect(none).toBeNull();
  });
});
