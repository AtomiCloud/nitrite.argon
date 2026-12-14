import { describe, expect, it } from 'vitest';
import type { TravelAnalysisBucketRes } from '@/lib/api/core/data-contracts';
import { QUARTERS, cellCount, parseTravelDate, pivotTravelAnalysis, rowTotal } from './travel-stats';

function bucket(over: Partial<TravelAnalysisBucketRes>): TravelAnalysisBucketRes {
  return {
    date: '01-07-2026',
    direction: 'WToJ',
    quarterStartHour: 0,
    tickets: 1,
    ...over,
  };
}

describe('parseTravelDate', () => {
  it('parses zinc wire format', () => {
    // Arrange: inputs are inline
    // Act
    const d = parseTravelDate('01-07-2026');
    // Assert
    expect(d).not.toBeNull();
    expect(d!.getUTCFullYear()).toBe(2026);
    expect(d!.getUTCMonth()).toBe(6); // July (0-indexed)
    expect(d!.getUTCDate()).toBe(1);
  });

  it('returns null on garbage', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = parseTravelDate(null);
    const fromEmpty = parseTravelDate('');
    const fromIso = parseTravelDate('2026-07-01'); // ISO is not wire format
    const fromGarbage = parseTravelDate('garbage');
    const fromUnpadded = parseTravelDate('1-7-2026'); // not zero-padded
    // Assert
    expect(fromNull).toBeNull();
    expect(fromEmpty).toBeNull();
    expect(fromIso).toBeNull();
    expect(fromGarbage).toBeNull();
    expect(fromUnpadded).toBeNull();
  });

  it('rejects impossible calendar dates by round-trip', () => {
    // Arrange: inputs are inline
    // Act
    const feb31 = parseTravelDate('31-02-2026');
    const dayZero = parseTravelDate('00-01-2026');
    const day32 = parseTravelDate('32-01-2026');
    // Assert
    expect(feb31).toBeNull();
    expect(dayZero).toBeNull();
    expect(day32).toBeNull();
  });
});

describe('QUARTERS ladder', () => {
  it('is exactly 0/6/12/18 in order', () => {
    // Arrange: nothing to set up; the exported ladder itself is under test
    // Act
    const quarters = [...QUARTERS];
    // Assert
    expect(quarters).toEqual([0, 6, 12, 18]);
  });
});

describe('pivotTravelAnalysis', () => {
  it('returns an empty array for empty input', () => {
    // Arrange: inputs are inline
    // Act
    const rows = pivotTravelAnalysis([]);
    // Assert
    expect(rows).toEqual([]);
  });

  it('pivots non-empty buckets and sums the per-day total', () => {
    // Arrange
    const rs = [
      bucket({ date: '01-07-2026', direction: 'WToJ', quarterStartHour: 0, tickets: 4 }),
      bucket({ date: '01-07-2026', direction: 'WToJ', quarterStartHour: 6, tickets: 3 }),
      bucket({ date: '01-07-2026', direction: 'JToW', quarterStartHour: 12, tickets: 2 }),
    ];
    // Act
    const [row] = pivotTravelAnalysis(rs);
    // Assert
    expect(row.date).toBe('01-07-2026');
    expect(row.isoDate).toBe('2026-07-01');
    expect(row.total).toBe(9);
    expect(row.byDirection.WToJ[0]).toBe(4);
    expect(row.byDirection.WToJ[6]).toBe(3);
    expect(row.byDirection.JToW[12]).toBe(2);
    expect(row.byDirection.WToJ[12]).toBeUndefined();
  });

  it('emits rows in insertion order (zinc returns ascending travel dates)', () => {
    // Arrange
    const rs = [
      bucket({ date: '03-07-2026', tickets: 1 }),
      bucket({ date: '01-07-2026', tickets: 1 }),
      bucket({ date: '02-07-2026', tickets: 1 }),
    ];
    // Act
    const rows = pivotTravelAnalysis(rs);
    // Assert
    expect(rows.map(r => r.date)).toEqual(['03-07-2026', '01-07-2026', '02-07-2026']);
  });

  it('handles missing buckets by leaving them absent (renderer reads 0)', () => {
    // Arrange
    const rs = [bucket({ quarterStartHour: 18, tickets: 5 })];
    // Act
    const [row] = pivotTravelAnalysis(rs);
    // Assert
    expect(row.byDirection.WToJ[18]).toBe(5);
    expect(row.byDirection.WToJ[0]).toBeUndefined();
  });

  it('merges duplicate (date, direction, quarter) rows so cells stay in sync with the total', () => {
    // Arrange
    // a duplicated bucket must not silently overwrite the cell while
    // double-counting row.total — the grid's Total column would no longer
    // equal the sum of its cells
    const rs = [bucket({ quarterStartHour: 6, tickets: 2 }), bucket({ quarterStartHour: 6, tickets: 3 })];
    // Act
    const [row] = pivotTravelAnalysis(rs);
    // Assert
    expect(row.byDirection.WToJ[6]).toBe(5);
    expect(row.total).toBe(5);
  });
});

describe('cellCount', () => {
  const rows = pivotTravelAnalysis([
    bucket({ date: '01-07-2026', direction: 'WToJ', quarterStartHour: 0, tickets: 4 }),
    bucket({ date: '01-07-2026', direction: 'JToW', quarterStartHour: 12, tickets: 2 }),
  ]);
  const [row] = rows;

  it('returns the bucket count when present', () => {
    // Arrange: the pivot row is built once at the top of this block
    // Act
    const wToJAt0 = cellCount(row, 'WToJ', 0);
    const jToWAt12 = cellCount(row, 'JToW', 12);
    // Assert
    expect(wToJAt0).toBe(4);
    expect(jToWAt12).toBe(2);
  });

  it('returns 0 for missing buckets, directions, or quarters', () => {
    // Arrange: the pivot row is built once at the top of this block
    // Act
    const missingQuarter = cellCount(row, 'WToJ', 12);
    const missingDirection = cellCount(row, 'JToW', 0);
    const unknownDirection = cellCount(row, 'Other', 0);
    // Assert
    expect(missingQuarter).toBe(0);
    expect(missingDirection).toBe(0);
    expect(unknownDirection).toBe(0);
  });
});

describe('rowTotal', () => {
  const rows = pivotTravelAnalysis([
    bucket({ date: '01-07-2026', direction: 'WToJ', quarterStartHour: 0, tickets: 4 }),
    bucket({ date: '01-07-2026', direction: 'WToJ', quarterStartHour: 6, tickets: 3 }),
    bucket({ date: '01-07-2026', direction: 'JToW', quarterStartHour: 12, tickets: 2 }),
  ]);
  const [row] = rows;

  it('sums every quarter across both directions for the "all" filter', () => {
    // Arrange: the pivot row is built once at the top of this block
    // Act
    const total = rowTotal(row, '');
    // Assert
    expect(total).toBe(9);
  });

  it('narrows to a single direction', () => {
    // Arrange: the pivot row is built once at the top of this block
    // Act
    const wToJ = rowTotal(row, 'WToJ');
    const jToW = rowTotal(row, 'JToW');
    // Assert
    expect(wToJ).toBe(7);
    expect(jToW).toBe(2);
  });

  it('returns 0 for a direction the day has no rows for', () => {
    // Arrange
    const [empty] = pivotTravelAnalysis([bucket({ direction: 'WToJ' })]);
    // Act
    const total = rowTotal(empty, 'JToW');
    // Assert
    expect(total).toBe(0);
  });
});
