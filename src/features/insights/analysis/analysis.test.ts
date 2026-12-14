import { describe, expect, it } from 'vitest';
import type {
  BookingAnalysisProfitBucketRes,
  BookingAnalysisRowRes,
  BookingAnalysisSummaryRes,
  BookingTerminalPnlRowRes,
  MonthlyAnalysisRes,
} from '@/lib/api/core/data-contracts';
import { toTerminalPnlRow } from '@/features/insights/pnl/terminal';
import {
  PROFIT_QUARTERS,
  boostSkipParam,
  boostView,
  clampBoostSkip,
  cellCostIncomplete,
  cellNet,
  cellProfit,
  dateSortKey,
  dayProfitNet,
  daysPresent,
  groupByDay,
  joinMonthlyWithdrawalCost,
  monthNet,
  monthSortKey,
  netOf,
  pickParam,
  pivotProfitBuckets,
  rangeNet,
  sortMonthly,
  urlDayParam,
} from './analysis';

function terminal(over: Partial<BookingTerminalPnlRowRes>): BookingTerminalPnlRowRes {
  return {
    month: '07-2026',
    deposits: 0,
    paymentFees: 0,
    gwRate: 0,
    completed: { count: 0, collected: 0, ktmbCost: 0, withActual: 0 },
    terminated: { count: 0, kept: 0, ktmbCostNet: 0, withExactRefund: 0 },
    withdrawals: { count: 0, gross: 0, feeIncome: 0, payoutFees: 0 },
    ...over,
  };
}

function row(over: Partial<BookingAnalysisRowRes>): BookingAnalysisRowRes {
  return {
    date: '01-07-2026',
    direction: 'WToJ',
    time: '08:00:00',
    ticketsCompleted: 1,
    grossRevenue: 30,
    ktmbCost: 5,
    ...over,
  };
}

describe('dateSortKey', () => {
  it('turns dd-MM-yyyy into a sortable yyyyMMdd key', () => {
    // Arrange: inputs are inline
    // Act
    const fifthOfJuly = dateSortKey('05-07-2026');
    const newYearsEve = dateSortKey('31-12-2025');
    // Assert
    expect(fifthOfJuly).toBe('20260705');
    expect(newYearsEve).toBe('20251231');
  });

  it('orders across month/year boundaries correctly', () => {
    // Arrange: inputs are inline
    // Act
    const firstOfJuly = dateSortKey('01-07-2026');
    const lastOfJune = dateSortKey('30-06-2026');
    const firstOfJanuary = dateSortKey('01-01-2026');
    const newYearsEve = dateSortKey('31-12-2025');
    // Assert
    // plain string comparison of dd-MM-yyyy would get these wrong
    expect(firstOfJuly > lastOfJune).toBe(true);
    expect(firstOfJanuary > newYearsEve).toBe(true);
  });

  it('returns "" for malformed dates', () => {
    // Arrange: inputs are inline
    // Act
    const fromIso = dateSortKey('2026-07-01');
    const fromEmpty = dateSortKey('');
    const fromGarbage = dateSortKey('garbage');
    // Assert
    expect(fromIso).toBe('');
    expect(fromEmpty).toBe('');
    expect(fromGarbage).toBe('');
  });
});

describe('monthSortKey', () => {
  it('turns MM-yyyy into a sortable yyyyMM key', () => {
    // Arrange: inputs are inline
    // Act
    const july = monthSortKey('07-2026');
    const december = monthSortKey('12-2025');
    const january = monthSortKey('01-2026');
    // Assert
    expect(july).toBe('202607');
    expect(december).toBe('202512');
    expect(january > december).toBe(true);
  });

  it('returns "" for malformed months', () => {
    // Arrange: inputs are inline
    // Act
    const fromIso = monthSortKey('2026-07');
    const fromEmpty = monthSortKey('');
    // Assert
    expect(fromIso).toBe('');
    expect(fromEmpty).toBe('');
  });
});

describe('groupByDay', () => {
  it('returns empty for no rows', () => {
    // Arrange: inputs are inline
    // Act
    const groups = groupByDay([]);
    // Assert
    expect(groups).toEqual([]);
  });

  it('groups rows by date with per-day totals including ktmb cost', () => {
    // Arrange
    const rows = [
      row({ date: '01-07-2026', time: '08:00:00', ticketsCompleted: 2, grossRevenue: 60, ktmbCost: 10 }),
      row({
        date: '01-07-2026',
        time: '17:00:00',
        direction: 'JToW',
        ticketsCompleted: 1,
        grossRevenue: 35,
        ktmbCost: 5,
      }),
      row({ date: '02-07-2026', time: '08:00:00', ticketsCompleted: 3, grossRevenue: 90, ktmbCost: 15 }),
    ];
    // Act
    const groups = groupByDay(rows);
    // Assert
    expect(groups).toHaveLength(2);
    // newest day first
    expect(groups[0].date).toBe('02-07-2026');
    expect(groups[0].tickets).toBe(3);
    expect(groups[0].gross).toBe(90);
    expect(groups[0].ktmbCost).toBe(15);
    expect(groups[1].date).toBe('01-07-2026');
    expect(groups[1].tickets).toBe(3);
    expect(groups[1].gross).toBe(95);
    expect(groups[1].ktmbCost).toBe(15);
    expect(groups[1].slots).toHaveLength(2);
  });

  it('treats a missing ktmbCost (old zinc) as 0', () => {
    // Arrange
    const oldZincRow = row({ ktmbCost: undefined });
    // Act
    const groups = groupByDay([oldZincRow]);
    // Assert
    expect(groups[0].ktmbCost).toBe(0);
    expect(groups[0].slots[0].ktmbCost).toBe(0);
  });

  it('sorts days newest first across month boundaries', () => {
    // Arrange
    const rows = [row({ date: '30-06-2026' }), row({ date: '01-07-2026' }), row({ date: '15-06-2026' })];
    // Act
    const groups = groupByDay(rows);
    // Assert
    expect(groups.map(g => g.date)).toEqual(['01-07-2026', '30-06-2026', '15-06-2026']);
  });

  it('sorts slots within a day by time then direction', () => {
    // Arrange
    const rows = [
      row({ time: '17:00:00', direction: 'WToJ' }),
      row({ time: '08:00:00', direction: 'WToJ' }),
      row({ time: '08:00:00', direction: 'JToW' }),
    ];
    // Act
    const groups = groupByDay(rows);
    // Assert
    expect(groups[0].slots.map(s => `${s.time} ${s.direction}`)).toEqual([
      '08:00:00 JToW',
      '08:00:00 WToJ',
      '17:00:00 WToJ',
    ]);
  });

  it('merges duplicate (direction, time) rows within a day', () => {
    // Arrange
    const rows = [
      row({ ticketsCompleted: 2, grossRevenue: 60, ktmbCost: 10 }),
      row({ ticketsCompleted: 1, grossRevenue: 30, ktmbCost: 5 }),
    ];
    // Act
    const groups = groupByDay(rows);
    // Assert
    expect(groups[0].slots).toHaveLength(1);
    expect(groups[0].slots[0].tickets).toBe(3);
    expect(groups[0].slots[0].gross).toBe(90);
    expect(groups[0].slots[0].ktmbCost).toBe(15);
  });
});

describe('daysPresent', () => {
  it('returns unique days newest first', () => {
    // Arrange
    const rows = [
      row({ date: '30-06-2026' }),
      row({ date: '02-07-2026' }),
      row({ date: '30-06-2026', time: '17:00:00' }),
      row({ date: '01-07-2026' }),
    ];
    // Act
    const days = daysPresent(rows);
    // Assert
    expect(days).toEqual(['02-07-2026', '01-07-2026', '30-06-2026']);
  });

  it('returns empty for no rows', () => {
    // Arrange: inputs are inline
    // Act
    const days = daysPresent([]);
    // Assert
    expect(days).toEqual([]);
  });
});

function month(over: Partial<MonthlyAnalysisRes>): MonthlyAnalysisRes {
  return {
    month: '07-2026',
    gross: 1000,
    ktmbCost: 200,
    gatewayPaymentFees: 30,
    gatewayPayoutFees: 20,
    internalFees: 50,
    net: 750,
    byDirection: [],
    ...over,
  };
}

describe('monthly net math', () => {
  it('netOf = gross − ktmb − both gateway legs (internal fees NOT subtracted)', () => {
    // Arrange
    const baseline = month({});
    const noCosts = month({ gross: 100, ktmbCost: 0, gatewayPaymentFees: 0, gatewayPayoutFees: 0 });
    const losing = month({ gross: 100, ktmbCost: 90, gatewayPaymentFees: 10, gatewayPayoutFees: 5 });
    // Act
    const baselineNet = netOf(baseline);
    const noCostsNet = netOf(noCosts);
    const losingNet = netOf(losing);
    // Assert
    expect(baselineNet).toBe(750);
    expect(noCostsNet).toBe(100);
    // a losing month goes negative
    expect(losingNet).toBe(-5);
  });

  it('monthNet prefers zinc precomputed net over the client formula', () => {
    // Arrange
    // deliberately inconsistent payload: zinc's net wins (authoritative decimals)
    const inconsistent = month({ net: 749.99 });
    // Act
    const net = monthNet(inconsistent);
    // Assert
    expect(net).toBe(749.99);
  });

  it('monthNet falls back to the formula when net is absent (old zinc)', () => {
    // Arrange
    const withoutNet = month({ net: undefined as unknown as number });
    // Act
    const net = monthNet(withoutNet);
    // Assert
    expect(net).toBe(750);
  });

  it('sortMonthly orders newest month first across year boundaries', () => {
    // Arrange
    const months = [month({ month: '12-2025' }), month({ month: '07-2026' }), month({ month: '01-2026' })];
    // Act
    const sorted = sortMonthly(months);
    // Assert
    expect(sorted.map(m => m.month)).toEqual(['07-2026', '01-2026', '12-2025']);
  });
});

describe('rangeNet', () => {
  function summary(over: Partial<BookingAnalysisSummaryRes>): BookingAnalysisSummaryRes {
    return {
      totalTickets: 10,
      totalGross: 500,
      totalKtmbCost: 100,
      deposits: { count: 0, captured: 0 },
      internalFees: { deposit: 0, withdrawal: 0, priority: 0, termination: 0 },
      gatewayFees: { payments: 20, payouts: 10, coverage: { paymentsWithFee: 5, paymentsTotal: 8 } },
      byDirection: [],
      ...over,
    };
  }

  it('subtracts ktmb cost and both gateway legs from gross', () => {
    // Arrange
    const current = summary({});
    // Act
    const net = rangeNet(current);
    // Assert
    expect(net).toBe(370);
  });

  it('degrades to plain gross on an old-zinc summary without the PR #39 fields', () => {
    // Arrange
    const oldZinc = summary({ totalKtmbCost: undefined, gatewayFees: undefined });
    // Act
    const net = rangeNet(oldZinc);
    // Assert
    expect(net).toBe(500);
  });
});

describe('boostView', () => {
  it('paid self-boost: no badges', () => {
    // Arrange: inputs are inline
    // Act
    const view = boostView({ free: false, fee: 5, grantedBy: null });
    // Assert
    expect(view).toEqual({
      free: false,
      admin: false,
      targeted: false,
    });
  });

  it('free self-boost is "Free (targeted)"', () => {
    // Arrange: inputs are inline
    // Act
    const view = boostView({ free: true, fee: null, grantedBy: null });
    // Assert
    expect(view).toEqual({
      free: true,
      admin: false,
      targeted: true,
    });
  });

  it('a null fee counts as free even without the flag (legacy rows)', () => {
    // Arrange: inputs are inline
    // Act
    const view = boostView({ free: false, fee: null, grantedBy: null });
    // Assert
    expect(view.free).toBe(true);
  });

  it('admin-granted boost gets the admin badge, not "targeted"', () => {
    // Arrange: inputs are inline
    // Act
    const v = boostView({ free: true, fee: null, grantedBy: 'admin-sub-123' });
    // Assert
    expect(v.admin).toBe(true);
    expect(v.free).toBe(true);
    expect(v.targeted).toBe(false);
  });

  it('an admin-granted PAID boost is admin but not free', () => {
    // Arrange: inputs are inline
    // Act
    const v = boostView({ free: false, fee: 10, grantedBy: 'admin-sub-123' });
    // Assert
    expect(v).toEqual({ free: false, admin: true, targeted: false });
  });

  it('an empty grantedBy string is not an admin grant', () => {
    // Arrange: inputs are inline
    // Act
    const v = boostView({ free: false, fee: 5, grantedBy: '' });
    // Assert
    expect(v.admin).toBe(false);
  });
});

describe('URL param helpers', () => {
  it('pickParam accepts only allowed values', () => {
    // Arrange: inputs are inline
    // Act
    const allowed = pickParam('monthly', ['overview', 'monthly']);
    const garbage = pickParam('garbage', ['overview', 'monthly']);
    const absent = pickParam(null, ['overview']);
    // Assert
    expect(allowed).toBe('monthly');
    expect(garbage).toBe('');
    expect(absent).toBe('');
  });

  it('urlDayParam accepts a real dd-MM-yyyy day', () => {
    // Arrange: inputs are inline
    // Act
    const fifthOfJuly = urlDayParam('05-07-2026');
    const leapDay = urlDayParam('29-02-2024');
    // Assert
    expect(fifthOfJuly).toBe('05-07-2026');
    expect(leapDay).toBe('29-02-2024');
  });

  it('urlDayParam rejects malformed or impossible dates', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = urlDayParam(null);
    const fromIso = urlDayParam('2026-07-05');
    const fromImpossibleDay = urlDayParam('31-02-2026');
    const fromNonLeapFeb29 = urlDayParam('29-02-2026');
    const fromDayZero = urlDayParam('00-07-2026');
    const fromGarbage = urlDayParam('garbage');
    // Assert
    expect(fromNull).toBe('');
    expect(fromIso).toBe('');
    expect(fromImpossibleDay).toBe('');
    expect(fromNonLeapFeb29).toBe('');
    expect(fromDayZero).toBe('');
    expect(fromGarbage).toBe('');
  });

  it('boostSkipParam converts a 1-indexed page to a 0-based Skip', () => {
    // Arrange: inputs are inline
    // Act
    const page1 = boostSkipParam('1', 50);
    const page2 = boostSkipParam('2', 50);
    const page4 = boostSkipParam('4', 50);
    const page3Of20 = boostSkipParam('3', 20);
    // Assert
    expect(page1).toBe(0);
    expect(page2).toBe(50);
    expect(page4).toBe(150);
    expect(page3Of20).toBe(40);
  });

  it('boostSkipParam falls back to the first page for absent or junk values', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = boostSkipParam(null, 50);
    const fromUndefined = boostSkipParam(undefined, 50);
    const fromEmpty = boostSkipParam('', 50);
    const fromGarbage = boostSkipParam('garbage', 50);
    const fromTrailingJunk = boostSkipParam('2abc', 50);
    // Assert
    expect(fromNull).toBe(0);
    expect(fromUndefined).toBe(0);
    expect(fromEmpty).toBe(0);
    expect(fromGarbage).toBe(0);
    expect(fromTrailingJunk).toBe(0);
  });

  it('boostSkipParam never yields a negative or fractional Skip', () => {
    // Arrange: inputs are inline
    // Act
    const zero = boostSkipParam('0', 50);
    const negative = boostSkipParam('-2', 50);
    const fractional = boostSkipParam('1.5', 50);
    const infinity = boostSkipParam('Infinity', 50);
    const notANumber = boostSkipParam('NaN', 50);
    // Assert
    // zinc rejects both; a hand-edited URL must degrade to page 1.
    expect(zero).toBe(0);
    expect(negative).toBe(0);
    expect(fractional).toBe(0);
    expect(infinity).toBe(0);
    expect(notANumber).toBe(0);
  });

  it('boostSkipParam tolerates a nonsensical limit rather than propagating it', () => {
    // Arrange: inputs are inline
    // Act
    const zeroLimit = boostSkipParam('3', 0);
    const negativeLimit = boostSkipParam('3', -50);
    const fractionalLimit = boostSkipParam('3', 1.5);
    // Assert
    expect(zeroLimit).toBe(0);
    expect(negativeLimit).toBe(0);
    expect(fractionalLimit).toBe(0);
  });

  it('clampBoostSkip pulls an out-of-range deep link back to the last real page', () => {
    // Arrange: 380 rows at 50/page → the last page starts at 350
    // Act
    const from9950 = clampBoostSkip(9950, 380, 50);
    const from400 = clampBoostSkip(400, 380, 50);
    const from380 = clampBoostSkip(380, 380, 50);
    // Assert
    expect(from9950).toBe(350); // ?boost=200
    expect(from400).toBe(350);
    expect(from380).toBe(350); // skip == total is already past the end
  });

  it('clampBoostSkip leaves an in-range page boundary alone', () => {
    // Arrange: inputs are inline
    // Act
    const from0 = clampBoostSkip(0, 380, 50);
    const from50 = clampBoostSkip(50, 380, 50);
    const from350 = clampBoostSkip(350, 380, 50);
    const from300 = clampBoostSkip(300, 380, 50);
    // Assert
    expect(from0).toBe(0);
    expect(from50).toBe(50);
    expect(from350).toBe(350);
    expect(from300).toBe(300);
  });

  it('clampBoostSkip snaps an off-grid offset down to its page boundary', () => {
    // Arrange: inputs are inline
    // the pager's prev/next guards count in whole pages, so an offset that is
    // not a multiple of the limit would leave them out of step
    // Act
    const from125 = clampBoostSkip(125, 380, 50);
    const from49 = clampBoostSkip(49, 380, 50);
    const from375 = clampBoostSkip(375, 380, 50);
    // Assert
    expect(from125).toBe(100);
    expect(from49).toBe(0);
    expect(from375).toBe(350);
  });

  it('clampBoostSkip lands on the final page for an exact multiple', () => {
    // Arrange: 400 rows at 50/page → 8 full pages, the last starting at 350
    // Act
    const from400 = clampBoostSkip(400, 400, 50);
    const from350 = clampBoostSkip(350, 400, 50);
    // Assert
    expect(from400).toBe(350);
    expect(from350).toBe(350);
  });

  it('clampBoostSkip treats an empty ledger as page 1, not a dead end', () => {
    // Arrange: inputs are inline
    // Act
    const from100 = clampBoostSkip(100, 0, 50);
    const from0 = clampBoostSkip(0, 0, 50);
    // Assert
    expect(from100).toBe(0);
    expect(from0).toBe(0);
  });

  it('clampBoostSkip tolerates nonsensical totals and limits', () => {
    // Arrange: inputs are inline
    // Act
    const negativeTotal = clampBoostSkip(100, -5, 50);
    const nanTotal = clampBoostSkip(100, Number.NaN, 50);
    const zeroLimit = clampBoostSkip(100, 380, 0);
    const negativeSkip = clampBoostSkip(-100, 380, 50);
    // Assert
    expect(negativeTotal).toBe(0);
    expect(nanTotal).toBe(0);
    expect(zeroLimit).toBe(0);
    expect(negativeSkip).toBe(0);
  });

  it('clampBoostSkip output always parses back to a reachable page', () => {
    // Arrange
    const cases = [
      [9950, 380],
      [400, 380],
      [125, 380],
      [1000, 40],
    ];
    // Act
    const clamped = cases.map(([skip, total]) => ({ c: clampBoostSkip(skip, total, 50), total }));
    // Assert
    // whatever it returns must be a clean multiple of the limit and in range
    for (const { c, total } of clamped) {
      expect(c % 50).toBe(0);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c < total || c === 0).toBe(true);
    }
  });

  it('boostSkipParam round-trips the serializer, so Back restores the same page', () => {
    // Arrange
    const limit = 50;
    const skips = [0, 50, 100, 500];
    // what serializeUrl writes: 1-indexed page, omitted when 0
    const params = skips.map(skip => (skip === 0 ? null : `${skip / limit + 1}`));
    // Act
    const restored = params.map(param => boostSkipParam(param, limit));
    // Assert
    for (const [i, skip] of restored.entries()) expect(skip).toBe(skips[i]);
  });
});

function profit(over: Partial<BookingAnalysisProfitBucketRes>): BookingAnalysisProfitBucketRes {
  return {
    date: '01-07-2026',
    quarterStartHour: 0,
    tickets: 2,
    revenue: 60,
    cost: 10,
    withActualCost: 2,
    ...over,
  };
}

describe('PROFIT_QUARTERS ladder', () => {
  it('is exactly 0/6/12/18 in order', () => {
    // Arrange: nothing to set up; the exported ladder itself is under test
    // Act
    const quarters = [...PROFIT_QUARTERS];
    // Assert
    expect(quarters).toEqual([0, 6, 12, 18]);
  });
});

describe('pivotProfitBuckets', () => {
  it('returns empty for no input', () => {
    // Arrange: inputs are inline
    // Act
    const rows = pivotProfitBuckets([]);
    // Assert
    expect(rows).toEqual([]);
  });

  it('places each (date, quarter) bucket into its own cell, summing day totals', () => {
    // Arrange
    // zinc returns one row per (date, quarter) with both directions already
    // merged on its side; the pivot maps each bucket to its cell and sums
    // every bucket on the day into the day totals
    const rs = [
      profit({ quarterStartHour: 0, tickets: 2, revenue: 60, cost: 10, withActualCost: 2 }),
      profit({ quarterStartHour: 6, tickets: 3, revenue: 90, cost: 15, withActualCost: 3 }),
      profit({ quarterStartHour: 12, tickets: 1, revenue: 30, cost: 5, withActualCost: 1 }),
    ];
    // Act
    const rows = pivotProfitBuckets(rs);
    // Assert
    expect(rows).toHaveLength(1);
    expect(rows[0].tickets).toBe(6);
    expect(rows[0].revenue).toBe(180);
    expect(rows[0].cost).toBe(30);
    expect(rows[0].withActualCost).toBe(6);
    expect(rows[0].cells[0].tickets).toBe(2);
    expect(rows[0].cells[6].tickets).toBe(3);
    expect(rows[0].cells[12].tickets).toBe(1);
    // absent buckets are NOT stored on the row — cellProfit() zero-fills
    expect(rows[0].cells[18]).toBeUndefined();
  });

  it('keeps one row per travel date in zinc insertion order', () => {
    // Arrange
    const rs = [profit({ date: '02-07-2026', tickets: 1 }), profit({ date: '01-07-2026', tickets: 1 })];
    // Act
    const rows = pivotProfitBuckets(rs);
    // Assert
    expect(rows.map(r => r.date)).toEqual(['02-07-2026', '01-07-2026']);
  });

  it('merges duplicate (date, quarter) rows so cells stay in sync with day totals', () => {
    // Arrange
    // zinc pre-groups, but a duplicated bucket must not silently overwrite
    // the cell while double-counting the day totals — the grid's Total
    // column would no longer equal the sum of its cells
    const rs = [
      profit({ quarterStartHour: 6, tickets: 2, revenue: 60, cost: 10, withActualCost: 2 }),
      profit({ quarterStartHour: 6, tickets: 3, revenue: 90, cost: 15, withActualCost: 1 }),
    ];
    // Act
    const [row] = pivotProfitBuckets(rs);
    // Assert
    expect(row.cells[6].tickets).toBe(5);
    expect(row.cells[6].revenue).toBe(150);
    expect(row.cells[6].cost).toBe(25);
    expect(row.cells[6].withActualCost).toBe(3);
    // cell sum equals day totals
    expect(row.tickets).toBe(5);
    expect(row.revenue).toBe(150);
    expect(row.cost).toBe(25);
    expect(row.withActualCost).toBe(3);
  });
});

describe('cellProfit', () => {
  const [row] = pivotProfitBuckets([
    profit({ quarterStartHour: 0, tickets: 2, revenue: 60, cost: 10, withActualCost: 1 }),
  ]);

  it('returns the present bucket verbatim', () => {
    // Arrange: the pivot row is built once at the top of this block
    // Act
    const cell = cellProfit(row, 0);
    // Assert
    expect(cell.tickets).toBe(2);
    expect(cell.revenue).toBe(60);
    expect(cell.cost).toBe(10);
    expect(cell.withActualCost).toBe(1);
  });

  it('zero-fills absent buckets so the renderer can read straight from the pivot', () => {
    // Arrange: the pivot row is built once at the top of this block
    // Act
    const c = cellProfit(row, 6);
    // Assert
    expect(c.tickets).toBe(0);
    expect(c.revenue).toBe(0);
    expect(c.cost).toBe(0);
    expect(c.withActualCost).toBe(0);
    expect(c.quarterStartHour).toBe(6);
  });
});

describe('cellNet & dayProfitNet', () => {
  it('net = revenue − cost (negative when the day costs more than it earns)', () => {
    // Arrange
    const winning = cellProfit(
      {
        date: '01-07-2026',
        cells: { 0: { quarterStartHour: 0, tickets: 2, revenue: 60, cost: 10, withActualCost: 2 } },
        tickets: 2,
        revenue: 60,
        cost: 10,
        withActualCost: 2,
      },
      0,
    );
    // Act
    const winningNet = cellNet(winning);
    // Assert
    expect(winningNet).toBe(50);

    // Arrange
    const losing = cellProfit(
      {
        date: '01-07-2026',
        cells: { 0: { quarterStartHour: 0, tickets: 2, revenue: 10, cost: 30, withActualCost: 2 } },
        tickets: 2,
        revenue: 10,
        cost: 30,
        withActualCost: 2,
      },
      0,
    );
    // Act
    const losingNet = cellNet(losing);
    // Assert
    expect(losingNet).toBe(-20);

    // Arrange
    const day = { date: '01-07-2026', cells: {}, tickets: 4, revenue: 70, cost: 40, withActualCost: 4 };
    // Act
    const dayNet = dayProfitNet(day);
    // Assert
    expect(dayNet).toBe(30);
  });
});

describe('cellCostIncomplete', () => {
  it('flags a cell whose actual-cost coverage is partial', () => {
    // Arrange: inputs are inline
    // Act
    const partial = cellCostIncomplete({ quarterStartHour: 0, tickets: 4, revenue: 120, cost: 30, withActualCost: 3 });
    const full = cellCostIncomplete({ quarterStartHour: 0, tickets: 4, revenue: 120, cost: 30, withActualCost: 4 });
    const empty = cellCostIncomplete({ quarterStartHour: 0, tickets: 0, revenue: 0, cost: 0, withActualCost: 0 });
    // Assert
    expect(partial).toBe(true);
    expect(full).toBe(false);
    expect(empty).toBe(false);
  });
});

describe('joinMonthlyWithdrawalCost', () => {
  it('keys the withdrawal cost by MM-yyyy month (cost = gwRate×gross + payoutFees − feeIncome)', () => {
    // Arrange
    const rows = [
      toTerminalPnlRow(
        terminal({
          month: '07-2026',
          gwRate: 0.03,
          withdrawals: { count: 2, gross: 300, feeIncome: 12, payoutFees: 4 },
        }),
      ),
      toTerminalPnlRow(
        terminal({
          month: '06-2026',
          gwRate: 0.05,
          withdrawals: { count: 1, gross: 100, feeIncome: 4, payoutFees: 1 },
        }),
      ),
    ];
    // Act
    const byMonth = joinMonthlyWithdrawalCost(rows);
    // Assert
    // 07-2026: 0.03×300 + 4 − 12 = 9 + 4 − 12 = 1 (a small loss)
    expect(byMonth.get('07-2026')?.cost).toBeCloseTo(1);
    expect(byMonth.get('07-2026')?.count).toBe(2);
    expect(byMonth.get('07-2026')?.gross).toBe(300);
    // 06-2026: 0.05×100 + 1 − 4 = 5 + 1 − 4 = 2
    expect(byMonth.get('06-2026')?.cost).toBeCloseTo(2);
  });

  it('cost is positive when channel costs exceed the 4% fee income (matches the Withdrawals tab sign)', () => {
    // Arrange
    const rows = [
      toTerminalPnlRow(
        terminal({
          month: '07-2026',
          gwRate: 0.03,
          withdrawals: { count: 3, gross: 500, feeIncome: 1, payoutFees: 5 },
        }),
      ),
    ];
    // Act
    const byMonth = joinMonthlyWithdrawalCost(rows);
    // Assert
    expect(byMonth.get('07-2026')?.cost).toBeGreaterThan(0);
  });

  it('keeps a zero cost on a zero-filled (no-activity) month rather than dropping it', () => {
    // Arrange
    // the terminal payload is zero-filled across the range, so a quiet month
    // still has a row — the join must surface it as a zero, not a hole
    const rows = [toTerminalPnlRow(terminal({ month: '05-2026' }))];
    // Act
    const byMonth = joinMonthlyWithdrawalCost(rows);
    // Assert
    expect(byMonth.get('05-2026')).toEqual({ cost: 0, count: 0, gross: 0 });
  });

  it('returns an empty map for no terminal rows', () => {
    // Arrange: inputs are inline
    // Act
    const byMonth = joinMonthlyWithdrawalCost([]);
    // Assert
    expect(byMonth.size).toBe(0);
  });
});
