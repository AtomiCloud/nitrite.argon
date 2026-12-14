import { describe, expect, it } from 'vitest';
import type { BookingAnalysisPnlRowRes, BookingTerminalPnlRowRes } from '@/lib/api/core/data-contracts';
import {
  PNL_TABS,
  completedProfit,
  contribution,
  costCoverage,
  ebitda,
  estimatedRecoveryCount,
  uncostedCompletedCount,
  grossRevenue,
  monthSortKey,
  pickParam,
  pnlCashNet,
  pnlTotals,
  pnlWithdrawalBreakdown,
  pnlZeroFill,
  profitPct,
  profitPctTotals,
  terminalTotals,
  terminalZeroFill,
  terminatedProfit,
  toTerminalPnlRow,
  withdrawalProfit,
} from './pnl';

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

function pnl(over: Partial<BookingAnalysisPnlRowRes>): BookingAnalysisPnlRowRes {
  return {
    month: '07-2026',
    deposits: 0,
    withdrawalCount: 0,
    withdrawalTotal: 0,
    withdrawalFeeIncome: 0,
    gatewayFees: 0,
    ticketRevenue: 0,
    ktmbCost: 0,
    ...over,
  };
}

describe('monthSortKey', () => {
  it('turns MM-yyyy into a sortable yyyyMM key', () => {
    // Arrange: inputs are inline
    // Act
    const key = monthSortKey('07-2026');
    const decBeforeJan = monthSortKey('12-2025') < monthSortKey('01-2026');
    // Assert
    expect(key).toBe('202607');
    expect(decBeforeJan).toBe(true);
  });

  it('rejects malformed and out-of-range months', () => {
    // Arrange: inputs are inline
    // Act
    const emptyKey = monthSortKey('');
    const isoShapedKey = monthSortKey('2026-07');
    const month13Key = monthSortKey('13-2026');
    const month00Key = monthSortKey('00-2026');
    // Assert
    expect(emptyKey).toBe('');
    expect(isoShapedKey).toBe('');
    expect(month13Key).toBe('');
    expect(month00Key).toBe('');
  });
});

describe('completedProfit', () => {
  it('is collected − ktmbCost − gwRate×collected', () => {
    // Arrange: inputs are inline
    // Act
    // every collected dollar carries its gateway-fee share (the month's
    // blended rate) to the completion event: 1000 − 300 − 0.03×1000 = 670
    const profit = completedProfit({ collected: 1000, ktmbCost: 300, gwRate: 0.03 });
    // Assert
    expect(profit).toBe(670);
  });

  it('negative when KTMB cost + fee share exceed the collected amount', () => {
    // Arrange: inputs are inline
    // Act
    const profit = completedProfit({ collected: 100, ktmbCost: 120, gwRate: 0.05 });
    // Assert
    expect(profit).toBe(-25);
  });

  it('zero on an all-zeros month', () => {
    // Arrange: inputs are inline
    // Act
    const profit = completedProfit({ collected: 0, ktmbCost: 0, gwRate: 0 });
    // Assert
    expect(profit).toBe(0);
  });
});

describe('terminatedProfit', () => {
  it('is kept − ktmbCostNet − gwRate×kept', () => {
    // Arrange: inputs are inline
    // Act
    // 200 kept, 50 of KTMB cost not recovered, 0.03×200 fee share = 144
    const profit = terminatedProfit({ kept: 200, ktmbCostNet: 50, gwRate: 0.03 });
    // Assert
    expect(profit).toBe(144);
  });

  it('negative when the unrecovered KTMB cost exceeds what was kept', () => {
    // Arrange: inputs are inline
    // Act
    const profit = terminatedProfit({ kept: 10, ktmbCostNet: 40, gwRate: 0 });
    // Assert
    expect(profit).toBe(-30);
  });
});

describe('withdrawalProfit', () => {
  it('is feeIncome − gwRate×gross − payoutFees', () => {
    // Arrange: inputs are inline
    // Act
    // withdrawn principal leaves with its gateway-fee share:
    // 40 − 0.03×340 − 8 = 21.8
    const profit = withdrawalProfit({ feeIncome: 40, withdrawalGross: 340, gwRate: 0.03, payoutFees: 8 });
    // Assert
    expect(profit).toBeCloseTo(21.8);
  });

  it('negative when fee income does not cover the channel costs', () => {
    // Arrange: inputs are inline
    // Act
    const profit = withdrawalProfit({ feeIncome: 1, withdrawalGross: 500, gwRate: 0.03, payoutFees: 5 });
    // Assert
    expect(profit).toBeCloseTo(-19);
  });
});

describe('pnlWithdrawalBreakdown', () => {
  it('returns the three signed components of withdrawalProfit', () => {
    // Arrange: inputs are inline
    // Act
    // 40 kept, 0.03×340=10.2 gateway share, 8 payout fees
    const breakdown = pnlWithdrawalBreakdown({ feeIncome: 40, withdrawalGross: 340, gwRate: 0.03, payoutFees: 8 });
    // Assert
    expect(breakdown).toEqual({
      feeIncome: 40,
      depositFee: 10.2,
      payoutFees: 8,
    });
  });

  it('its feeIncome − depositFee − payoutFees equals withdrawalProfit', () => {
    // Arrange
    // the breakdown is purely a presentation of withdrawalProfit's parts;
    // summing the three components must reproduce it exactly (otherwise the
    // renderer can't show the breakdown as a faithful decomposition)
    const r = { feeIncome: 40, withdrawalGross: 340, gwRate: 0.03, payoutFees: 8 };
    // Act
    const b = pnlWithdrawalBreakdown(r);
    const expected = withdrawalProfit(r);
    // Assert
    expect(b.feeIncome - b.depositFee - b.payoutFees).toBeCloseTo(expected);
  });

  it('zero on an all-zeros row (no activity, no fee, no channel costs)', () => {
    // Arrange: inputs are inline
    // Act
    const breakdown = pnlWithdrawalBreakdown({ feeIncome: 0, withdrawalGross: 0, gwRate: 0, payoutFees: 0 });
    // Assert
    expect(breakdown).toEqual({
      feeIncome: 0,
      depositFee: 0,
      payoutFees: 0,
    });
  });

  it('exposes the dominant cost on a high-volume month', () => {
    // Arrange: inputs are inline
    // Act
    // typical shape: deposit fee materialized >> fee income kept — the
    // reason the withdrawal line is normally a small net number despite the
    // 4% gross fee: gwRate ≈ 0.033 on a gross of 1000 alone is 33, while
    // feeIncome (4% of 1000) is 40. Sums to a thin +7 before payout fees.
    const b = pnlWithdrawalBreakdown({ feeIncome: 40, withdrawalGross: 1000, gwRate: 0.033, payoutFees: 5 });
    // Assert
    expect(b.feeIncome).toBe(40);
    expect(b.depositFee).toBeCloseTo(33);
    expect(b.payoutFees).toBe(5);
    // deposit fee should dwarf payout fees (it's the dominant channel cost)
    expect(b.depositFee).toBeGreaterThan(b.payoutFees);
  });
});

describe('contribution', () => {
  it('sums the three terminal-event profit lines', () => {
    // Arrange
    const r = toTerminalPnlRow(
      terminal({
        gwRate: 0.03,
        completed: { count: 10, collected: 1000, ktmbCost: 300, withActual: 10 },
        terminated: { count: 2, kept: 200, ktmbCostNet: 50, withExactRefund: 2 },
        withdrawals: { count: 5, gross: 340, feeIncome: 40, payoutFees: 8 },
      }),
    );
    // Act
    // 670 + 144 + 21.8
    const contrib = contribution(r);
    // Assert
    expect(contrib).toBeCloseTo(835.8);
  });
});

describe('estimatedRecoveryCount', () => {
  it('counts terminated bookings without an exact KTMB refund', () => {
    // Arrange: inputs are inline
    // Act
    const estimatedFromPartlyRefunded = estimatedRecoveryCount({ terminatedCount: 5, withExactRefund: 3 });
    const estimatedFromFullyRefunded = estimatedRecoveryCount({ terminatedCount: 5, withExactRefund: 5 });
    // Assert
    expect(estimatedFromPartlyRefunded).toBe(2);
    expect(estimatedFromFullyRefunded).toBe(0);
  });

  it('never goes negative on a defective payload', () => {
    // Arrange: inputs are inline
    // Act
    const count = estimatedRecoveryCount({ terminatedCount: 2, withExactRefund: 4 });
    // Assert
    expect(count).toBe(0);
  });
});

describe('uncostedCompletedCount', () => {
  it('counts completed bookings with no captured KTMB cost', () => {
    // Arrange: inputs are inline
    // Act
    const uncostedWithFewActual = uncostedCompletedCount({ completedCount: 5265, withActual: 3 });
    const uncostedWithAllActual = uncostedCompletedCount({ completedCount: 10, withActual: 10 });
    // Assert
    expect(uncostedWithFewActual).toBe(5262);
    expect(uncostedWithAllActual).toBe(0);
  });

  it('never goes negative on a defective payload', () => {
    // Arrange: inputs are inline
    // Act
    const count = uncostedCompletedCount({ completedCount: 2, withActual: 4 });
    // Assert
    expect(count).toBe(0);
  });
});

describe('costCoverage', () => {
  it('reports the fraction of completed bookings carrying a real cost', () => {
    // Arrange: inputs are inline
    // Act
    const partialCoverage = costCoverage({ completedCount: 200, withActual: 50 });
    const fullCoverage = costCoverage({ completedCount: 10, withActual: 10 });
    // Assert
    expect(partialCoverage).toBe(0.25);
    expect(fullCoverage).toBe(1);
  });

  it('treats a month with no completed bookings as fully covered', () => {
    // Arrange: inputs are inline
    // Act
    // Nothing to cost means nothing understated — the marker must stay off
    // rather than divide by zero and render NaN%.
    const coverage = costCoverage({ completedCount: 0, withActual: 0 });
    // Assert
    expect(coverage).toBe(1);
  });

  it('clamps a defective payload into 0..1', () => {
    // Arrange: inputs are inline
    // Act
    const clampedHigh = costCoverage({ completedCount: 2, withActual: 4 });
    const clampedLow = costCoverage({ completedCount: 2, withActual: -1 });
    // Assert
    expect(clampedHigh).toBe(1);
    expect(clampedLow).toBe(0);
  });
});

describe('terminalZeroFill', () => {
  it('inserts an all-zeros row for every calendar month in the range', () => {
    // Arrange: inputs are inline
    // zinc only returns months with activity; the page reads better as a
    // continuous series, so the renderer wants one row per month.
    // Act
    const rows = terminalZeroFill([terminal({ month: '02-2026', deposits: 100 })], '01-2026', '04-2026');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['01-2026', '02-2026', '03-2026', '04-2026']);
    expect(rows[0].deposits).toBe(0);
    expect(rows[1].deposits).toBe(100);
    expect(rows[3].gwRate).toBe(0);
  });

  it("flattens zinc's nested wire shape into the renderer row", () => {
    // Arrange: inputs are inline
    // Act
    const rows = terminalZeroFill(
      [
        terminal({
          month: '01-2026',
          deposits: 500,
          paymentFees: 15,
          gwRate: 0.03,
          completed: { count: 4, collected: 400, ktmbCost: 100, withActual: 4 },
          terminated: { count: 3, kept: 60, ktmbCostNet: 10, withExactRefund: 1 },
          withdrawals: { count: 2, gross: 80, feeIncome: 6, payoutFees: 2 },
        }),
      ],
      '01-2026',
      '01-2026',
    );
    // Assert
    expect(rows).toEqual([
      {
        month: '01-2026',
        deposits: 500,
        paymentFees: 15,
        gwRate: 0.03,
        completedCount: 4,
        collected: 400,
        ktmbCost: 100,
        withActual: 4,
        terminatedCount: 3,
        kept: 60,
        ktmbCostNet: 10,
        withExactRefund: 1,
        withdrawalCount: 2,
        withdrawalGross: 80,
        feeIncome: 6,
        payoutFees: 2,
        // an older zinc sends no infrastructure: nothing deducted, flagged missing
        infrastructure: 0,
        infraDays: 31,
        infraDaysInMonth: 31,
        infraSource: 'missing',
      },
    ]);
  });

  it('handles year boundaries correctly', () => {
    // Arrange: inputs are inline
    // Act
    const rows = terminalZeroFill([terminal({ month: '01-2027', deposits: 50 })], '11-2026', '02-2027');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['11-2026', '12-2026', '01-2027', '02-2027']);
    expect(rows[2].deposits).toBe(50);
  });

  it('falls back to a pass-through ascending sort when bounds are malformed', () => {
    // Arrange: inputs are inline
    // Act
    const rows = terminalZeroFill([terminal({ month: '04-2026' }), terminal({ month: '02-2026' })], '', '');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['02-2026', '04-2026']);
  });

  it('sorts the fallback across year boundaries by the numeric key', () => {
    // Arrange: inputs are inline
    // Act
    const rows = terminalZeroFill([terminal({ month: '01-2026' }), terminal({ month: '11-2025' })], '', 'bogus');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['11-2025', '01-2026']);
  });
});

describe('terminalTotals', () => {
  const rows = terminalZeroFill(
    [
      terminal({
        month: '01-2026',
        deposits: 1000,
        paymentFees: 30,
        gwRate: 0.03,
        completed: { count: 10, collected: 800, ktmbCost: 200, withActual: 10 },
        terminated: { count: 2, kept: 100, ktmbCostNet: 20, withExactRefund: 1 },
        withdrawals: { count: 3, gross: 300, feeIncome: 30, payoutFees: 6 },
      }),
      terminal({
        month: '02-2026',
        deposits: 500,
        paymentFees: 25,
        gwRate: 0.05,
        completed: { count: 5, collected: 450, ktmbCost: 100, withActual: 5 },
        terminated: { count: 1, kept: 50, ktmbCostNet: 10, withExactRefund: 1 },
        withdrawals: { count: 1, gross: 100, feeIncome: 10, payoutFees: 2 },
      }),
    ],
    '01-2026',
    '02-2026',
  );

  it('sums the raw columns', () => {
    // Arrange: the rows fixture is shared at describe scope
    // Act
    const t = terminalTotals(rows);
    // Assert
    expect(t.deposits).toBe(1500);
    expect(t.paymentFees).toBe(55);
    expect(t.completedCount).toBe(15);
    expect(t.collected).toBe(1250);
    expect(t.ktmbCost).toBe(300);
    expect(t.withActual).toBe(15);
    expect(t.terminatedCount).toBe(3);
    expect(t.kept).toBe(150);
    expect(t.ktmbCostNet).toBe(30);
    expect(t.withExactRefund).toBe(2);
    expect(t.withdrawalCount).toBe(4);
    expect(t.withdrawalGross).toBe(400);
    expect(t.feeIncome).toBe(40);
    expect(t.payoutFees).toBe(8);
  });

  it('sums the MONTHLY profit lines rather than re-running the formulas on a blended rate', () => {
    // Arrange: the rows fixture is shared at describe scope
    // Act
    const t = terminalTotals(rows);
    // re-running the formula over the summed columns with the range-blended
    // rate recognizes the wrong fee share when monthly rates differ —
    // 1250 − 300 − (55/1500)×1250 ≈ 904.17 ≠ 903.5 — so assert the guard
    // actually matters
    const blended = t.collected - t.ktmbCost - t.gwRate * t.collected;
    // Assert
    // month 1: 800−200−0.03×800=576; month 2: 450−100−0.05×450=327.5
    expect(t.completedProfit).toBeCloseTo(903.5);
    // month 1: 100−20−0.03×100=77; month 2: 50−10−0.05×50=37.5
    expect(t.terminatedProfit).toBeCloseTo(114.5);
    // month 1: 30−0.03×300−6=15; month 2: 10−0.05×100−2=3
    expect(t.withdrawalProfit).toBeCloseTo(18);
    expect(t.contribution).toBeCloseTo(903.5 + 114.5 + 18);
    // no infrastructure from zinc here: nothing deducted, flagged missing
    expect(t.ebitda).toBeCloseTo(t.contribution);
    expect(t.infraSource).toBe('missing');
    expect(Math.abs(blended - t.completedProfit)).toBeGreaterThan(0.1);
  });

  it('blends the totals gwRate chip from summed fees over summed deposits', () => {
    // Arrange: the rows fixture is shared at describe scope
    // Act
    const t = terminalTotals(rows);
    // Assert
    expect(t.gwRate).toBeCloseTo(55 / 1500);
  });

  it('returns zeros (and a 0 rate) for empty input', () => {
    // Arrange: inputs are inline
    // Act
    const t = terminalTotals([]);
    // Assert
    expect(t.deposits).toBe(0);
    expect(t.gwRate).toBe(0);
    expect(t.ebitda).toBe(0);
  });
});

describe('pnlCashNet', () => {
  it('subtracts NET payouts (gross − fee kept) and gateway fees from deposits', () => {
    // Arrange: inputs are inline
    // Act
    // withdrawalTotal is the gross wallet debit; only Amount − Fee leaves the
    // bank — the fee stays with BunnyBooker, so cash out is the net payout.
    const net = pnlCashNet({
      month: '',
      deposits: 1000,
      withdrawalCount: 5,
      withdrawalTotal: 340,
      withdrawalFeeIncome: 40,
      gatewayFees: 12,
      ticketRevenue: 0,
      ktmbCost: 0,
    });
    // Assert
    expect(net).toBe(688);
  });

  it('negative when outflows + fees exceed deposits', () => {
    // Arrange: inputs are inline
    // Act
    const net = pnlCashNet({
      month: '',
      deposits: 100,
      withdrawalCount: 2,
      withdrawalTotal: 200,
      withdrawalFeeIncome: 0,
      gatewayFees: 5,
      ticketRevenue: 0,
      ktmbCost: 0,
    });
    // Assert
    expect(net).toBe(-105);
  });

  it('does NOT credit earned revenue (deposits include ticket-payments)', () => {
    // Arrange: inputs are inline
    // Act
    // A high-ticket-revenue month can have small deposits because customers
    // paid straight through; the cash view must NOT credit the cash position
    // with earned revenue — that double-counts and lives in the earned view.
    const net = pnlCashNet({
      month: '',
      deposits: 0,
      withdrawalCount: 0,
      withdrawalTotal: 0,
      withdrawalFeeIncome: 0,
      gatewayFees: 0,
      ticketRevenue: 9999,
      ktmbCost: 0,
    });
    // Assert
    expect(net).toBe(0);
  });
});

describe('pnlZeroFill', () => {
  it('inserts an all-zeros row for every calendar month in the range', () => {
    // Arrange: inputs are inline
    // Act
    const rows = pnlZeroFill([pnl({ month: '02-2026', deposits: 100 })], '01-2026', '04-2026');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['01-2026', '02-2026', '03-2026', '04-2026']);
    expect(rows[0].deposits).toBe(0);
    expect(rows[1].deposits).toBe(100);
    expect(rows[2].deposits).toBe(0);
    expect(rows[3].deposits).toBe(0);
  });

  it('keeps the payload verbatim when its months already cover the range', () => {
    // Arrange: inputs are inline
    // Act
    const rows = pnlZeroFill([pnl({ month: '03-2026' }), pnl({ month: '01-2026' })], '01-2026', '03-2026');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['01-2026', '02-2026', '03-2026']);
    expect(rows[1].deposits).toBe(0);
  });

  it('handles year boundaries correctly', () => {
    // Arrange: inputs are inline
    // Act
    const rows = pnlZeroFill([pnl({ month: '01-2027', deposits: 50 })], '11-2026', '02-2027');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['11-2026', '12-2026', '01-2027', '02-2027']);
    expect(rows[2].deposits).toBe(50);
  });

  it('falls back to a pass-through ascending sort when bounds are malformed', () => {
    // Arrange: inputs are inline
    // the picker can't produce a bad label, but defensiveness pays off when
    // zinc returns a single month and we ask it to fill a range it has no
    // way to know about (e.g. bounds are empty strings)
    // Act
    const rows = pnlZeroFill([pnl({ month: '04-2026' }), pnl({ month: '02-2026' })], '', '');
    // Assert
    expect(rows.map(r => r.month)).toEqual(['02-2026', '04-2026']);
  });
});

describe('pnlTotals', () => {
  it('sums every column across the rows', () => {
    // Arrange: inputs are inline
    // Act
    const total = pnlTotals([
      {
        month: '01-2026',
        deposits: 100,
        withdrawalCount: 1,
        withdrawalTotal: 20,
        withdrawalFeeIncome: 5,
        gatewayFees: 3,
        ticketRevenue: 200,
        ktmbCost: 50,
      },
      {
        month: '02-2026',
        deposits: 300,
        withdrawalCount: 2,
        withdrawalTotal: 60,
        withdrawalFeeIncome: 8,
        gatewayFees: 7,
        ticketRevenue: 400,
        ktmbCost: 90,
      },
    ]);
    // totals compose with the same formula; cash subtracts NET payouts:
    // 400 − (80 − 13) − 10 = 323
    const cash = pnlCashNet(total);
    // Assert
    expect(total.deposits).toBe(400);
    expect(total.withdrawalCount).toBe(3);
    expect(total.withdrawalTotal).toBe(80);
    expect(total.withdrawalFeeIncome).toBe(13);
    expect(total.gatewayFees).toBe(10);
    expect(total.ticketRevenue).toBe(600);
    expect(total.ktmbCost).toBe(140);
    expect(cash).toBe(323);
  });

  it('returns zeros for empty input', () => {
    // Arrange: inputs are inline
    // Act
    const total = pnlTotals([]);
    // Assert
    expect(total).toEqual({
      month: '',
      deposits: 0,
      withdrawalCount: 0,
      withdrawalTotal: 0,
      withdrawalFeeIncome: 0,
      gatewayFees: 0,
      ticketRevenue: 0,
      ktmbCost: 0,
    });
  });
});

describe('pickParam', () => {
  it('accepts only allowed values and falls back to ""', () => {
    // Arrange: inputs are inline
    // Act
    const cash = pickParam('cash', PNL_TABS);
    const earned = pickParam('earned', PNL_TABS);
    const unknown = pickParam('bogus', PNL_TABS);
    const missing = pickParam(null, PNL_TABS);
    // Assert
    expect(cash).toBe('cash');
    expect(earned).toBe('earned');
    expect(unknown).toBe('');
    expect(missing).toBe('');
  });
});

// zinc's per-month infrastructure block (EBITDA after infrastructure)
const infra = (amount: number, days = 31, daysInMonth = 31, source = 'settings') => ({
  amount,
  days,
  daysInMonth,
  source,
});

describe('grossRevenue', () => {
  it('sums collected + kept + feeIncome', () => {
    // Arrange: inputs are inline
    // Act
    const revenue = grossRevenue({ collected: 1000, kept: 200, feeIncome: 40 });
    // Assert
    expect(revenue).toBe(1240);
  });

  it('zero on an all-zeros row', () => {
    // Arrange: inputs are inline
    // Act
    const revenue = grossRevenue({ collected: 0, kept: 0, feeIncome: 0 });
    // Assert
    expect(revenue).toBe(0);
  });
});

describe('contribution vs ebitda', () => {
  const legs = {
    gwRate: 0.03,
    completed: { count: 10, collected: 1000, ktmbCost: 300, withActual: 10 },
    terminated: { count: 2, kept: 200, ktmbCostNet: 50, withExactRefund: 2 },
    withdrawals: { count: 5, gross: 340, feeIncome: 40, payoutFees: 8 },
  };

  it('contribution is the three profit lines; EBITDA is contribution minus zinc infrastructure', () => {
    // Arrange
    const r = toTerminalPnlRow(terminal({ ...legs, infrastructure: infra(500) }));
    // Act
    const contrib = contribution(r);
    const ebit = ebitda(r);
    // Assert
    expect(contrib).toBeCloseTo(835.8);
    expect(r.infrastructure).toBe(500);
    expect(ebit).toBeCloseTo(335.8);
  });

  it('uses whatever zinc charged — an effective-dated change, not a constant', () => {
    // Arrange
    const r = toTerminalPnlRow(terminal({ ...legs, infrastructure: infra(654.84) }));
    // Act
    const ebit = ebitda(r);
    // Assert
    expect(ebit).toBeCloseTo(835.8 - 654.84);
  });

  it('a prorated edge month subtracts only the prorated amount', () => {
    // Arrange
    const r = toTerminalPnlRow(terminal({ ...legs, month: '09-2026', infrastructure: infra(250, 15, 30) }));
    // Act
    const ebit = ebitda(r);
    // Assert
    expect(r.infraDays).toBe(15);
    expect(r.infraDaysInMonth).toBe(30);
    expect(ebit).toBeCloseTo(585.8);
  });

  it('no settings configured: zinc charges 0, EBITDA equals contribution, source says none', () => {
    // Arrange
    const r = toTerminalPnlRow(terminal({ ...legs, infrastructure: infra(0, 31, 31, 'none') }));
    // Act
    const ebit = ebitda(r);
    const contrib = contribution(r);
    // Assert
    expect(ebit).toBeCloseTo(contrib);
    expect(r.infraSource).toBe('none');
  });

  it('carries the assumed flag through', () => {
    // Arrange: the legs fixture is shared at describe scope
    // Act
    const r = toTerminalPnlRow(terminal({ ...legs, infrastructure: infra(500, 31, 31, 'assumed') }));
    // Assert
    expect(r.infraSource).toBe('assumed');
  });

  it('an older zinc that sends no infrastructure deducts nothing and is flagged missing (never a guessed amount)', () => {
    // Arrange
    const r = toTerminalPnlRow(terminal(legs));
    // Act
    const ebit = ebitda(r);
    const contrib = contribution(r);
    // Assert
    expect(r.infrastructure).toBe(0);
    expect(r.infraSource).toBe('missing');
    expect(ebit).toBeCloseTo(contrib);
  });

  it('negative when the month earned less than its infrastructure', () => {
    // Arrange
    const r = toTerminalPnlRow(
      terminal({ completed: { count: 1, collected: 100, ktmbCost: 50, withActual: 1 }, infrastructure: infra(500) }),
    );
    // Act
    const ebit = ebitda(r);
    // Assert
    expect(ebit).toBe(-450);
  });
});

describe('profitPct', () => {
  it('is EBITDA (already after infra) ÷ grossRevenue', () => {
    // Arrange: inputs are inline
    // Act
    const pct = profitPct({ collected: 1000, kept: 200, feeIncome: 40, ebitda: 335.8 });
    // Assert
    expect(pct).toBeCloseTo(335.8 / 1240);
  });

  it('returns null when there is no recognized revenue (avoids NaN%)', () => {
    // Arrange: inputs are inline
    // Act
    const flatMonthPct = profitPct({ collected: 0, kept: 0, feeIncome: 0, ebitda: 0 });
    // even when EBITDA itself is non-zero (infra on a quiet month), with no
    // revenue there's no margin to express — the UI shows an em-dash
    const lossMonthPct = profitPct({ collected: 0, kept: 0, feeIncome: 0, ebitda: -500 });
    // Assert
    expect(flatMonthPct).toBeNull();
    expect(lossMonthPct).toBeNull();
  });

  it('negative when infra eats more than the month contributed', () => {
    // Arrange: inputs are inline
    // Act
    const pct = profitPct({ collected: 100, kept: 0, feeIncome: 0, ebitda: -450 });
    // Assert
    expect(pct).toBeCloseTo(-4.5);
  });
});

describe('terminalTotals infrastructure', () => {
  const jan = terminal({
    month: '01-2026',
    deposits: 1000,
    paymentFees: 30,
    gwRate: 0.03,
    completed: { count: 10, collected: 800, ktmbCost: 200, withActual: 10 },
    terminated: { count: 2, kept: 100, ktmbCostNet: 20, withExactRefund: 1 },
    withdrawals: { count: 3, gross: 300, feeIncome: 30, payoutFees: 6 },
    infrastructure: infra(500),
  });
  const feb = terminal({
    month: '02-2026',
    deposits: 500,
    paymentFees: 25,
    gwRate: 0.05,
    completed: { count: 5, collected: 450, ktmbCost: 100, withActual: 5 },
    terminated: { count: 1, kept: 50, ktmbCostNet: 10, withExactRefund: 1 },
    withdrawals: { count: 1, gross: 100, feeIncome: 10, payoutFees: 2 },
    infrastructure: infra(800, 28, 28),
  });

  it('sums each month’s own charge and subtracts it from summed contribution', () => {
    // Arrange: the jan/feb fixtures are shared at describe scope
    // contribution: Jan 668 (576 + 77 + 15), Feb 368 (327.5 + 37.5 + 3)
    // Act
    const t = terminalTotals(terminalZeroFill([jan, feb], '01-2026', '02-2026'));
    // Assert
    expect(t.contribution).toBeCloseTo(1036);
    expect(t.infrastructure).toBe(1300);
    expect(t.ebitda).toBeCloseTo(1036 - 1300);
    expect(t.infraSource).toBe('settings');
  });

  it('a month zinc omits is charged 0 (zinc emits an infra-only row for every charged month)', () => {
    // Arrange: the jan fixture is shared at describe scope
    // Act
    const rows = terminalZeroFill([jan], '01-2026', '02-2026');
    const t = terminalTotals(rows);
    // Assert
    expect(rows[1].infrastructure).toBe(0);
    expect(t.infrastructure).toBe(500);
  });

  it('an older zinc range is flagged missing in the totals', () => {
    // Arrange: inputs are inline
    // Act
    const old = terminalZeroFill([terminal({ month: '02-2026' })], '01-2026', '03-2026');
    const t = terminalTotals(old);
    // Assert
    expect(old.map(r => r.infrastructure)).toEqual([0, 0, 0]);
    expect(t.infraSource).toBe('missing');
  });

  it('flags the totals when any month was assumed', () => {
    // Arrange: the jan/feb fixtures are shared at describe scope
    // Act
    const t = terminalTotals(
      terminalZeroFill([jan, { ...feb, infrastructure: infra(800, 28, 28, 'assumed') }], '01-2026', '02-2026'),
    );
    // Assert
    expect(t.infraSource).toBe('assumed');
  });
});

describe('profitPctTotals', () => {
  it('is Σ EBITDA (each month after its own infra) ÷ Σ grossRevenue', () => {
    // Arrange: inputs are inline
    // Act
    const rows = terminalZeroFill(
      [
        terminal({
          month: '01-2026',
          deposits: 1000,
          paymentFees: 30,
          gwRate: 0.03,
          completed: { count: 10, collected: 800, ktmbCost: 200, withActual: 10 },
          terminated: { count: 2, kept: 100, ktmbCostNet: 20, withExactRefund: 1 },
          withdrawals: { count: 3, gross: 300, feeIncome: 30, payoutFees: 6 },
          infrastructure: infra(500),
        }),
        terminal({ month: '02-2026', infrastructure: infra(500, 28, 28) }),
      ],
      '01-2026',
      '02-2026',
    );
    // contribution 668 (completed=576, terminated=77, withdrawal=15);
    // Σ EBITDA = 668 − 500 − 500 = −332 (the quiet February still burns)
    // Σ revenue = 800 + 100 + 30 = 930
    const pct = profitPctTotals(rows);
    // Assert
    expect(pct).toBeCloseTo(-332 / 930);
  });

  it('returns null when there is no revenue in the range', () => {
    // Arrange: inputs are inline
    // Act
    const emptyPct = profitPctTotals([]);
    const quiet = terminalZeroFill([terminal({ month: '01-2026' })], '01-2026', '03-2026');
    const quietPct = profitPctTotals(quiet);
    // Assert
    expect(emptyPct).toBeNull();
    expect(quietPct).toBeNull();
  });
});
