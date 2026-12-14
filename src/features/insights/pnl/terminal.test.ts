import { describe, expect, it } from 'vitest';
import type { BookingTerminalPnlRowRes } from '@/lib/api/core/data-contracts';
import {
  blendedLossPct,
  monthRange,
  monthSortKey,
  pnlWithdrawalBreakdown,
  terminalTotals,
  terminalZeroFill,
  toTerminalPnlRow,
  withdrawalLossAmount,
  withdrawalProfit,
  withdrawalTotals,
} from './terminal';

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

describe('withdrawalLossAmount', () => {
  it('is gwRate×gross + payoutFees − feeIncome (positive = loss)', () => {
    // Arrange
    // 0.03×340 + 8 − 40 = 10.2 + 8 − 40 = −21.8 (a gain — fee income won)
    // Act
    const loss = withdrawalLossAmount({ feeIncome: 40, withdrawalGross: 340, gwRate: 0.03, payoutFees: 8 });
    // Assert
    expect(loss).toBeCloseTo(-21.8);
  });

  it('positive when channel costs exceed the 4% fee income', () => {
    // Arrange: inputs are inline
    // Act
    const loss = withdrawalLossAmount({ feeIncome: 1, withdrawalGross: 500, gwRate: 0.03, payoutFees: 5 });
    // Assert
    expect(loss).toBeCloseTo(19);
  });

  it('is the negation of withdrawalProfit (definitionally)', () => {
    // Arrange
    const r = { feeIncome: 40, withdrawalGross: 340, gwRate: 0.03, payoutFees: 8 };
    // Act
    const loss = withdrawalLossAmount(r);
    // Assert
    expect(loss).toBeCloseTo(-withdrawalProfit(r));
  });

  it('zero on an all-zeros row', () => {
    // Arrange: inputs are inline
    // Act
    const loss = withdrawalLossAmount({ feeIncome: 0, withdrawalGross: 0, gwRate: 0, payoutFees: 0 });
    // Assert
    expect(loss).toBe(0);
  });
});

describe('blendedLossPct', () => {
  it('is net loss per withdrawn dollar as a fraction', () => {
    // Arrange
    // (−21.8) / 340 ≈ −0.0641 — fee income exceeds costs, so per-dollar is
    // a small gain (negative loss)
    // Act
    const pct = blendedLossPct({ feeIncome: 40, withdrawalGross: 340, gwRate: 0.03, payoutFees: 8 });
    // Assert
    expect(pct).toBeCloseTo(-21.8 / 340);
  });

  it('returns null when no gross was paid out (avoids NaN%)', () => {
    // Arrange: inputs are inline
    // Act
    const allZeros = blendedLossPct({ feeIncome: 0, withdrawalGross: 0, gwRate: 0.03, payoutFees: 0 });
    const costsOnly = blendedLossPct({ feeIncome: 5, withdrawalGross: 0, gwRate: 0.03, payoutFees: 2 });
    // Assert
    expect(allZeros).toBeNull();
    expect(costsOnly).toBeNull();
  });

  it('positive when channel costs exceed fee income (real loss per dollar)', () => {
    // Arrange
    // 19 / 500 = 0.038 → 3.8% of every paid-out dollar is lost
    // Act
    const pct = blendedLossPct({ feeIncome: 1, withdrawalGross: 500, gwRate: 0.03, payoutFees: 5 });
    // Assert
    expect(pct).toBeCloseTo(19 / 500);
  });
});

describe('withdrawalTotals', () => {
  it('sums raw columns and re-derives netLoss + blendedLossPct on the totals', () => {
    // Arrange
    const rows = terminalZeroFill(
      [
        terminal({
          month: '01-2026',
          deposits: 1000,
          paymentFees: 30,
          gwRate: 0.03,
          withdrawals: { count: 3, gross: 300, feeIncome: 30, payoutFees: 6 },
        }),
        terminal({
          month: '02-2026',
          deposits: 500,
          paymentFees: 25,
          gwRate: 0.05,
          withdrawals: { count: 1, gross: 100, feeIncome: 10, payoutFees: 2 },
        }),
      ],
      '01-2026',
      '02-2026',
    );
    // Act
    const t = withdrawalTotals(rows);
    // Assert
    expect(t.count).toBe(4);
    expect(t.gross).toBe(400);
    expect(t.feeIncome).toBe(40);
    // depositFee = 0.03×300 + 0.05×100 = 9 + 5 = 14 (each month keeps its own
    // gwRate — we cannot pre-blend)
    expect(t.depositFee).toBeCloseTo(14);
    expect(t.payoutFees).toBe(8);
    // netLoss = 14 + 8 − 40 = −18 (a gain on the range)
    expect(t.netLoss).toBeCloseTo(-18);
    // blended on the SUM: −18 / 400 = −0.045
    expect(t.blendedLossPct).toBeCloseTo(-18 / 400);
  });

  it('blendedLossPct is null when the whole range had zero gross', () => {
    // Arrange: inputs are inline
    // Act
    const t = withdrawalTotals([
      toTerminalPnlRow(terminal({ month: '01-2026' })),
      toTerminalPnlRow(terminal({ month: '02-2026' })),
    ]);
    // Assert
    expect(t.gross).toBe(0);
    expect(t.netLoss).toBe(0);
    expect(t.blendedLossPct).toBeNull();
  });
});

describe('monthSortKey / monthRange (smoke tests after extraction)', () => {
  it('monthSortKey still works for the shared module callers', () => {
    // Arrange: inputs are inline
    // Act
    const july = monthSortKey('07-2026');
    const month13 = monthSortKey('13-2026');
    // Assert
    expect(july).toBe('202607');
    expect(month13).toBe('');
  });

  it('monthRange is exported and usable from outside the file', () => {
    // Arrange: inputs are inline
    // Act
    const quarter = monthRange('01-2026', '03-2026');
    const fromBogus = monthRange('bogus', '03-2026');
    // Assert
    expect(quarter).toEqual(['01-2026', '02-2026', '03-2026']);
    expect(fromBogus).toEqual([]);
  });
});

// Sanity: re-exporting terminalTotals keeps /pnl compatible
describe('terminalTotals re-export', () => {
  it('is the same shape pnl.ts used before the extraction', () => {
    // Arrange
    const rows = terminalZeroFill(
      [
        terminal({
          month: '01-2026',
          deposits: 1000,
          paymentFees: 30,
          gwRate: 0.03,
          completed: { count: 10, collected: 800, ktmbCost: 200, withActual: 10 },
        }),
      ],
      '01-2026',
      '01-2026',
    );
    // Act
    const t = terminalTotals(rows);
    // Assert
    expect(t.completedProfit).toBeCloseTo(800 - 200 - 0.03 * 800);
  });
});

// Sanity: pnlWithdrawalBreakdown still works through the shared module
describe('pnlWithdrawalBreakdown re-export', () => {
  it('returns the three components unchanged', () => {
    // Arrange: inputs are inline
    // Act
    const breakdown = pnlWithdrawalBreakdown({ feeIncome: 40, withdrawalGross: 340, gwRate: 0.03, payoutFees: 8 });
    // Assert
    expect(breakdown).toEqual({
      feeIncome: 40,
      depositFee: 10.2,
      payoutFees: 8,
    });
  });
});
