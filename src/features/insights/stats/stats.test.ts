import { describe, expect, it } from 'vitest';
import type { BookingStatRes } from '@/lib/api/core/data-contracts';
import { aggregate, deliveryMeetsCutoff, failedOf, rateOf, toStatRow } from './stats';
import { DELIVERY_BUCKETS, demandBucketOf, leadBucketOf } from '@/lib/stats/buckets';

function row(over: Partial<BookingStatRes>): BookingStatRes {
  return {
    dayOfWeek: 'Monday',
    time: '08:00:00',
    direction: 'WToJ',
    bucket: '24h',
    priority: false,
    demandBucket: '0-5',
    deliveryBucket: null,
    total: 0,
    completed: 0,
    refunded: 0,
    cancelled: 0,
    terminated: 0,
    other: 0,
    ...over,
  };
}

describe('deliveryMeetsCutoff', () => {
  it('passes buckets at or above the cutoff', () => {
    // Arrange: inputs are inline
    // Act
    const atCutoffMeets = deliveryMeetsCutoff('2h', '2h');
    const aboveCutoffMeets = deliveryMeetsCutoff('12h', '2h');
    const openEndedMeets = deliveryMeetsCutoff('48h+', '2h');
    // Assert
    expect(atCutoffMeets).toBe(true);
    expect(aboveCutoffMeets).toBe(true);
    expect(openEndedMeets).toBe(true);
  });

  it('fails buckets below the cutoff', () => {
    // Arrange: inputs are inline
    // Act
    const oneHourUnder2hMeets = deliveryMeetsCutoff('1h', '2h');
    const sixHoursUnder12hMeets = deliveryMeetsCutoff('6h', '12h');
    // Assert
    expect(oneHourUnder2hMeets).toBe(false);
    expect(sixHoursUnder12hMeets).toBe(false);
  });

  it('fails null/unknown delivery buckets (unverifiable = not timely)', () => {
    // Arrange: inputs are inline
    // Act
    const nullBucketMeets = deliveryMeetsCutoff(null, '2h');
    const undefinedBucketMeets = deliveryMeetsCutoff(undefined, '2h');
    const unknownBucketMeets = deliveryMeetsCutoff('garbage', '2h');
    // Assert
    expect(nullBucketMeets).toBe(false);
    expect(undefinedBucketMeets).toBe(false);
    expect(unknownBucketMeets).toBe(false);
  });
});

describe('aggregate + rateOf without a delivery cutoff', () => {
  const rs = [
    row({ deliveryBucket: '12h', total: 10, completed: 6, refunded: 2, cancelled: 1 }),
    row({ deliveryBucket: '1h', total: 5, completed: 3, refunded: 1, cancelled: 1 }),
    row({ deliveryBucket: null, total: 4, completed: 0, refunded: 3, cancelled: 0 }),
  ];

  it('keeps timely === completed so the rate is the classic definition', () => {
    // Arrange: the rows fixture `rs` is shared at describe scope
    // Act
    const a = aggregate(rs);
    const refundRate = rateOf(a, 'refund');
    const refundCancelRate = rateOf(a, 'refundCancel');
    // Assert
    expect(a.completed).toBe(9);
    expect(a.timely).toBe(9);
    // refund only: 9 / (9 + 6)
    expect(refundRate).toBeCloseTo(60);
    // refund + cancel: 9 / (9 + 6 + 2)
    expect(refundCancelRate).toBeCloseTo((9 / 17) * 100);
  });
});

describe('aggregate + rateOf with a delivery cutoff', () => {
  const rs = [
    // delivered 12h out: timely under a 2h cutoff
    row({ deliveryBucket: '12h', total: 10, completed: 6, refunded: 2, cancelled: 1 }),
    // delivered 1h out: below the 2h cutoff → completed but NOT timely
    row({ deliveryBucket: '1h', total: 5, completed: 3, refunded: 1, cancelled: 1 }),
    // legacy completed row without a delivery bucket → NOT timely
    row({ deliveryBucket: null, total: 4, completed: 2, refunded: 1, cancelled: 0 }),
  ];

  it('shrinks the numerator to timely completions, denominator unchanged', () => {
    // Arrange: the rows fixture `rs` is shared at describe scope
    // Act
    const a = aggregate(rs, '2h');
    const failed = failedOf(a, 'refund');
    const refundRate = rateOf(a, 'refund');
    const refundCancelRate = rateOf(a, 'refundCancel');
    // Assert
    expect(a.completed).toBe(11);
    expect(a.timely).toBe(6);
    expect(failed).toBe(4);
    // numerator = 6 timely; denominator = completed(11) + refunded(4) = 15
    expect(refundRate).toBeCloseTo(40);
    // refund + cancel denominator: 11 + 4 + 2 = 17
    expect(refundCancelRate).toBeCloseTo((6 / 17) * 100);
  });

  it('a stricter cutoff can only lower the rate', () => {
    // Arrange: the rows fixture `rs` is shared at describe scope
    // Act
    const loose = rateOf(aggregate(rs, '2h'), 'refund') ?? 0;
    const strict = rateOf(aggregate(rs, '24h'), 'refund') ?? 0;
    // Assert
    expect(strict).toBeLessThanOrEqual(loose);
  });

  it('cutoff at the tightest offered bucket (2h) still fails 1h deliveries', () => {
    // Arrange: inputs are inline
    // Act
    const a = aggregate([row({ deliveryBucket: '1h', total: 2, completed: 2 })], '2h');
    const rate = rateOf(a, 'refund');
    // Assert
    expect(a.timely).toBe(0);
    expect(rate).toBe(0);
  });

  it('rate can hit 0% while completions exist (all late)', () => {
    // Arrange: inputs are inline
    // Act
    const a = aggregate([row({ deliveryBucket: '1h', total: 3, completed: 2, refunded: 1 })], '48h+');
    const rate = rateOf(a, 'refund');
    // Assert
    expect(rate).toBe(0);
  });

  it('null rate only when nothing resolved', () => {
    // Arrange: inputs are inline
    // Act
    const a = aggregate([row({ total: 5, completed: 0, refunded: 0, cancelled: 3 })], '2h');
    const refundRate = rateOf(a, 'refund');
    const refundCancelRate = rateOf(a, 'refundCancel');
    // Assert
    expect(refundRate).toBeNull();
    expect(refundCancelRate).toBe(0);
  });
});

describe('toStatRow with a delivery cutoff', () => {
  it('surfaces timely as num and the unchanged denominator as den', () => {
    // Arrange
    const rs = [
      row({ deliveryBucket: '24h', total: 8, completed: 5, refunded: 2, cancelled: 1 }),
      row({ deliveryBucket: '1h', total: 4, completed: 2, refunded: 1, cancelled: 0 }),
    ];
    // Act
    const r = toStatRow('k', 'label', '', rs, 'refund', '12h');
    // without a cutoff the same slice reads 70%
    const r0 = toStatRow('k', 'label', '', rs, 'refund');
    // Assert
    expect(r.num).toBe(5);
    expect(r.den).toBe(10); // completed 7 + refunded 3
    expect(r.rate).toBeCloseTo(50);
    expect(r0.num).toBe(7);
    expect(r0.rate).toBeCloseTo(70);
  });
});

describe('shared bucket ladders (zinc twins)', () => {
  it('lead bucket boundaries are inclusive on the tight side', () => {
    // Arrange: inputs are inline (lead hours before departure)
    // Act
    const at6h = leadBucketOf(6);
    const justPast6h = leadBucketOf(6.01);
    const atDeparture = leadBucketOf(0);
    const pastDeparture = leadBucketOf(-1);
    const at24h = leadBucketOf(24);
    const oneWeekOut = leadBucketOf(24 * 7);
    const farOut = leadBucketOf(24 * 200);
    // Assert
    expect(at6h).toBe('6h');
    expect(justPast6h).toBe('12h');
    expect(atDeparture).toBe('6h');
    expect(pastDeparture).toBe('6h'); // past departure → tightest bucket
    expect(at24h).toBe('24h');
    expect(oneWeekOut).toBe('1w');
    expect(farOut).toBe('6m+');
  });

  it('demand bucket boundaries match zinc', () => {
    // Arrange: inputs are inline
    // Act
    const zero = demandBucketOf(0);
    const five = demandBucketOf(5);
    const six = demandBucketOf(6);
    const twenty = demandBucketOf(20);
    const thirty = demandBucketOf(30);
    const thirtyOne = demandBucketOf(31);
    // Assert
    expect(zero).toBe('0-5');
    expect(five).toBe('0-5');
    expect(six).toBe('5-10');
    expect(twenty).toBe('10-20');
    expect(thirty).toBe('20-30');
    expect(thirtyOne).toBe('30+');
  });

  it('delivery ladder order is shortest first', () => {
    // Arrange: inputs are inline
    // Act
    const first = DELIVERY_BUCKETS[0];
    const last = DELIVERY_BUCKETS.at(-1);
    // Assert
    expect(first).toBe('1h');
    expect(last).toBe('48h+');
  });
});
