import { describe, expect, it } from 'vitest';
import { BATCH_LIMIT, buildSlots, planBookableTimes, pricingMissed, timesToPrice } from './policy';

// 2027-03-10 is far from any real "now"; SGT wall-clock cutoffs are relative to the explicit `now`.
const date = '10-03-2027';
const timetable = ['06:00:00', '09:00:00', '12:00:00', '15:00:00'];
// 2027-03-10 08:00 SGT = 00:00 UTC; cutoff is 3h => 11:00 SGT
const now = new Date('2027-03-10T00:00:00.000Z');
const schedule = { jToWExcluded: ['15:00:00'], wToJExcluded: [], confirmed: true } as never;

describe('planBookableTimes', () => {
  it('drops the day exclusions and everything inside the booking cutoff', () => {
    // Arrange
    const input = { date, direction: 'JToW' as const, schedule, timetable, now };
    // Act
    const { times } = planBookableTimes(input);
    // Assert
    expect(times).toEqual(['12:00:00']);
  });

  it('keeps an excluded time for the other direction', () => {
    // Arrange
    const input = { date, direction: 'WToJ' as const, schedule, timetable, now };
    // Act
    const { times } = planBookableTimes(input);
    // Assert
    expect(times).toEqual(['12:00:00', '15:00:00']);
  });

  it('is deterministic for the same explicit clock', () => {
    // Arrange
    const input = { date, direction: 'JToW' as const, schedule, timetable, now };
    // Act
    const a = planBookableTimes(input);
    const b = planBookableTimes(input);
    // Assert
    expect(a).toEqual(b);
  });
});

describe('timesToPrice / pricingMissed', () => {
  it('caps the batch at the pricing limit', () => {
    // Arrange
    const many = Array.from({ length: BATCH_LIMIT + 5 }, (_, i) => `t${i}`);
    // Act
    const priced = timesToPrice(many);
    // Assert
    expect(priced).toHaveLength(BATCH_LIMIT);
  });

  it('flags a priced time the batch answer omitted', () => {
    // Arrange
    const priced = ['09:00:00', '12:00:00'];
    // Act
    const missed = pricingMissed(priced, [{ time: '09:00:00' } as never]);
    const ok = pricingMissed(priced, [{ time: '09:00:00' }, { time: '12:00:00' }] as never);
    // Assert
    expect(missed).toBe(true);
    expect(ok).toBe(false);
  });
});

describe('buildSlots', () => {
  it('joins counts, prices and release labels by time, with null price on a miss', () => {
    // Arrange
    const release = { directionAwaiting: false, awaitingTimes: ['12:00:00'] };
    const counts = [{ time: '09:00:00', ticketsNeeded: 3 }] as never;
    const prices = [{ time: '09:00:00' }] as never;
    // Act
    const slots = buildSlots(['09:00:00', '12:00:00'], counts, prices, release);
    // Assert
    expect(slots[0]).toMatchObject({ time: '09:00:00', awaitingRelease: false });
    expect(slots[0].price).not.toBeNull();
    expect(slots[1]).toMatchObject({ time: '12:00:00', price: null, awaitingRelease: true });
  });
});
