import { describe, expect, it } from 'vitest';
import {
  assembleKtmbFareRequests,
  assemblePartnerRequest,
  assemblePreviewRequest,
  assembleSettingsRequest,
  effectiveAtParam,
  blockingReasons,
  byMonthDescending,
  coveragePct,
  fareNote,
  daysInMonth,
  defaultDueDate,
  defaultIssueDate,
  defaultMonth,
  defaultSeq,
  emptyKtmbFareForm,
  emptyManualInputs,
  faresFromInputs,
  fxRate,
  halfFareSgd,
  ktmbFareErrors,
  ktmbFareHistory,
  monthClosed,
  monthName,
  monthParam,
  partnerErrors,
  partnerExists,
  partnerFormFrom,
  payableTotal,
  parseApiDate,
  periodLabel,
  periodMonthParam,
  recentMonths,
  routeKeyOf,
  settingsErrors,
  settingsFormFrom,
  settingsHalves,
  termsReasons,
  statusVariant,
  toApiDate,
  topupsMissing,
  type InvoiceComputedRes,
  type InvoiceInputRouteRes,
  type InvoiceInputRowRes,
  type InvoiceSettingsRes,
  type InvoiceSummaryRes,
  type InvoiceTermsRes,
  type KtmbCostChangeRes,
  type KtmbFareForm,
  type PartnerForm,
  type SettingsForm,
} from './invoices';

// August 2026 as zinc actually gathers it. Every figure below is production —
// the same month the second pair of invoices (BB-2026-0801-C / -Z) was issued
// from, so a change that breaks the assembly breaks against a real document
// rather than a made-up one.
const AUGUST_INPUTS: InvoiceInputRowRes = {
  month: '08-2026',
  grossDeposits: 70413,
  fees: { gateway: 1565, paymentMethod: 1561.85 },
  refundFeesExcluded: 57.5,
  routes: [
    {
      key: 'jbw',
      direction: 1,
      tickets: 2879,
      revenue: 29169,
      terminated: { count: 212, keptRevenue: 1065 },
      priority: { paid: 104, fee: 1040, free: 37 },
    },
    {
      key: 'wjb',
      direction: 2,
      tickets: 2386,
      revenue: 24050,
      terminated: { count: 182, keptRevenue: 922.5 },
      priority: { paid: 164, fee: 1640, free: 57 },
    },
  ],
  withdrawals: { count: 69, total: 3183, income: 127.32, withFee: 69 },
  topups: { myr: 45000, sgd: 14309.49 },
};

const TERMS: InvoiceTermsRes = {
  marketingSharePct: 50,
  infrastructure: 500,
  recoveryPerBoost: 10,
  recoveryPerTicket: 3,
  partners: [
    { suffix: 'C', name: 'CLEON', roundingPreference: 'down' },
    { suffix: 'Z', name: 'ZOEY', roundingPreference: 'up' },
  ],
};

const AUGUST_FARES = { jbw: 5, wjb: 16.15 };

const AUGUST = { year: 2026, month: 8 };

describe('dates', () => {
  it('reports the length of the invoiced month', () => {
    // Arrange
    const august = { year: 2026, month: 8 };
    const june = { year: 2026, month: 6 };
    const february = { year: 2026, month: 2 };
    // A leap February would shorten the period line by a day if this were
    // hard-coded — the label prints on the document.
    const leapFebruary = { year: 2028, month: 2 };
    // Act
    const augustDays = daysInMonth(august);
    const juneDays = daysInMonth(june);
    const februaryDays = daysInMonth(february);
    const leapFebruaryDays = daysInMonth(leapFebruary);
    // Assert
    expect(augustDays).toBe(31);
    expect(juneDays).toBe(30);
    expect(februaryDays).toBe(28);
    expect(leapFebruaryDays).toBe(29);
  });

  it('uses zincs month-precision wire format', () => {
    // Arrange
    const december = { year: 2026, month: 12 };
    // Act
    const augustParam = monthParam(AUGUST);
    const decemberParam = monthParam(december);
    // Assert
    expect(augustParam).toBe('08-2026');
    expect(decemberParam).toBe('12-2026');
  });

  // ISO over the wire is a 400 from zinc. This is the trap the P&L page
  // already documents, repeated here because the failure is a rejected
  // request rather than a wrong number and looks like an outage.
  it('sends dates as dd-MM-yyyy, not ISO', () => {
    // Arrange
    const date = { year: 2026, month: 9, day: 2 };
    // Act
    const apiDate = toApiDate(date);
    const periodStart = periodMonthParam(AUGUST);
    // Assert
    expect(apiDate).toBe('02-09-2026');
    expect(periodStart).toBe('01-08-2026');
  });

  it('round-trips a wire date', () => {
    // Arrange: inputs are inline
    // Act
    const wireDate = parseApiDate('02-09-2026');
    const isoDate = parseApiDate('2026-09-02');
    const missing = parseApiDate(null);
    // Assert
    expect(wireDate).toEqual({ year: 2026, month: 9, day: 2 });
    expect(isoDate).toBeNull();
    expect(missing).toBeNull();
  });

  it('defaults the issue date to the 2nd of the following month', () => {
    // Arrange: inputs are inline
    // Act
    const issueDate = defaultIssueDate(AUGUST);
    // Assert
    // exactly what August's invoice printed
    expect(issueDate).toBe('02-09-2026');
  });

  it('rolls the year over in December', () => {
    // Arrange
    const december = { year: 2026, month: 12 };
    // Act
    const issueDate = defaultIssueDate(december);
    // Assert
    expect(issueDate).toBe('02-01-2027');
  });

  it('defaults the due date to 14 days after issue', () => {
    // Arrange
    const issueDate = '02-09-2026';
    // Act
    const dueDate = defaultDueDate(issueDate);
    // Assert
    expect(dueDate).toBe('16-09-2026');
  });

  it('carries the due date into the next month', () => {
    // Arrange
    const issueDate = '25-09-2026';
    // Act
    const dueDate = defaultDueDate(issueDate);
    // Assert
    expect(dueDate).toBe('09-10-2026');
  });

  it('prints the period the way the document does', () => {
    // Arrange: inputs are inline
    // Act
    const label = periodLabel(AUGUST);
    const name = monthName(AUGUST);
    // Assert
    expect(label).toBe('1–31 Aug 2026');
    expect(name).toBe('August 2026');
  });

  it('numbers the first invoice of a month 01', () => {
    // Arrange
    // June, July and August were 0601 / 0701 / 0801
    const june = { year: 2026, month: 6 };
    // Act
    const juneSeq = defaultSeq(june);
    const augustSeq = defaultSeq(AUGUST);
    const augustReissue = defaultSeq(AUGUST, 2);
    // Assert
    expect(juneSeq).toBe('0601');
    expect(augustSeq).toBe('0801');
    expect(augustReissue).toBe('0802');
  });
});

describe('the measured FX rate', () => {
  it('is SGD billed over MYR loaded', () => {
    // Arrange
    const topups = AUGUST_INPUTS.topups;
    // Act
    const rate = fxRate(topups);
    const printed = Number(fxRate(topups).toFixed(5));
    // Assert
    // August: 45,000 RM cost 14,309.49 SGD. The document printed 0.31799 at
    // 5dp, but the full-precision value is what every fare is multiplied by.
    expect(rate).toBeCloseTo(0.3179886667, 9);
    expect(printed).toBe(0.31799);
  });

  // The reason zinc reports two sums rather than a rate: the blend must be
  // sum-over-sum across the month. This asserts the page does not re-derive it
  // some other way.
  it('blends the whole month rather than averaging days', () => {
    // Arrange
    const averagedDaily = (3200 / 10_000 + 5785.64 / 18_100) / 2;
    // Act
    const blended = fxRate({ myr: 10_000 + 18_100, sgd: 3200 + 5785.64 });
    // Assert
    expect(blended).not.toBeCloseTo(averagedDaily, 6);
  });

  it('reports a month with no top-ups as missing rather than a rate of zero', () => {
    // Arrange
    const noTopups = { myr: 0, sgd: 0 };
    // Act
    const emptyIsMissing = topupsMissing(noTopups);
    const emptyRate = fxRate(noTopups);
    const augustIsMissing = topupsMissing(AUGUST_INPUTS.topups);
    // Assert
    expect(emptyIsMissing).toBe(true);
    expect(emptyRate).toBe(0);
    expect(augustIsMissing).toBe(false);
  });
});

describe('faresFromInputs', () => {
  const withFares = (jbw: number | null | undefined, wjb: number | null | undefined): InvoiceInputRowRes => ({
    ...AUGUST_INPUTS,
    routes: [
      { ...AUGUST_INPUTS.routes[0], ktmbFare: jbw },
      { ...AUGUST_INPUTS.routes[1], ktmbFare: wjb },
    ],
  });

  // The month's own fare, keyed by the route it was gathered for — so the two
  // directions cannot be swapped (2,879 JB→Woodlands tickets at RM 16.15
  // would still look like a complete invoice).
  it('reads each route’s fare for the invoiced month', () => {
    // Arrange
    const inputs = withFares(5, 16.15);
    // Act
    const fares = faresFromInputs(inputs);
    // Assert
    expect(fares).toEqual(AUGUST_FARES);
  });

  it('reports a month with no fare as zero rather than guessing', () => {
    // Arrange
    // Zero is what blockingReasons refuses on. Today's fare would be a wrong
    // cost for a past month that looks right.
    const wjbMissing = withFares(5, null);
    const bothMissing = withFares(undefined, undefined);
    // Act
    const faresWithoutWjb = faresFromInputs(wjbMissing);
    const faresWithoutBoth = faresFromInputs(bothMissing);
    const faresWithoutInputs = faresFromInputs(null);
    // Assert
    expect(faresWithoutWjb).toEqual({ jbw: 5, wjb: 0 });
    expect(faresWithoutBoth).toEqual({ jbw: 0, wjb: 0 });
    expect(faresWithoutInputs).toEqual({ jbw: 0, wjb: 0 });
  });

  it('keeps a configured zero as zero, which still blocks', () => {
    // Arrange
    const inputs = withFares(0, 16.15);
    // Act
    const fares = faresFromInputs(inputs);
    const reasons = blockingReasons(inputs, TERMS, faresFromInputs(inputs));
    // Assert
    expect(fares).toEqual({ jbw: 0, wjb: 16.15 });
    expect(reasons).toContain('invoices.blocked.noFare');
  });

  it('unblocks once the month has a fare on every route with tickets', () => {
    // Arrange
    const inputs = withFares(5, 16.15);
    // Act
    const reasons = blockingReasons(inputs, TERMS, faresFromInputs(inputs));
    // Assert
    expect(reasons).not.toContain('invoices.blocked.noFare');
  });
});

describe('halfFareSgd', () => {
  // The KTMB cost written off on terminations. Checked against August's
  // issued invoice, which printed 168.53 and 467.33.
  it('reproduces the figures on the issued August invoice', () => {
    // Arrange
    const rate = fxRate(AUGUST_INPUTS.topups);
    // Act
    const jbwWriteOff = halfFareSgd(212, 5, rate);
    const wjbWriteOff = halfFareSgd(182, 16.15, rate);
    // Assert
    expect(jbwWriteOff).toBe(168.53);
    expect(wjbWriteOff).toBe(467.33);
  });

  it('is zero when nothing terminated', () => {
    // Arrange: inputs are inline
    // Act
    const writeOff = halfFareSgd(0, 16.15, 0.3179886);
    // Assert
    expect(writeOff).toBe(0);
  });
});

describe('assemblePreviewRequest', () => {
  const req = assemblePreviewRequest({
    month: AUGUST,
    inputs: AUGUST_INPUTS,
    terms: TERMS,
    fares: AUGUST_FARES,
    manual: emptyManualInputs(AUGUST_INPUTS),
    issueDate: '02-09-2026',
    dueDate: '16-09-2026',
    seq: '0801',
  });

  it('labels the period as the document prints it', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const period = req.period;
    // Assert
    expect(period).toEqual({ label: '1–31 Aug 2026', monthName: 'August 2026', seq: '0801' });
  });

  it('passes the gathered month through untouched', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const grossDeposits = req.grossDeposits;
    const fees = req.fees;
    const refundFeesExcluded = req.refundFeesExcluded;
    const withdrawals = req.withdrawals;
    const withdrawalFee = req.withdrawalFee;
    // Assert
    expect(grossDeposits).toBe(70413);
    expect(fees).toEqual({ gateway: 1565, paymentMethod: 1561.85 });
    expect(refundFeesExcluded).toBe(57.5);
    expect(withdrawals).toEqual({ count: 69, total: 3183 });
    expect(withdrawalFee).toEqual({ income: 127.32, withFee: 69, count: 69 });
  });

  it('sends the top-ups as one blended row', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const topups = req.topups;
    // Assert
    // The engine only ever uses the ratio of the totals; the itemized table on
    // the document is presentation, and zinc reports the pair.
    expect(topups).toEqual([{ date: '', rm: 45000, sgd: 14309.49 }]);
  });

  it('labels routes as the invoice prints them and carries the fare', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const jbw = req.routes.find(r => r.key === 'jbw')!;
    const wjb = req.routes.find(r => r.key === 'wjb')!;
    // Assert
    expect(jbw.label).toBe('JB → WOODLANDS');
    expect(jbw.short).toBe('JB→W');
    expect(wjb.fareRm).toBe(16.15);
    expect(jbw.tickets).toBe(2879);
    expect(jbw.revenue).toBe(29169);
  });

  it('converts the terminated write-off to SGD before it crosses the wire', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const jbw = req.routes.find(r => r.key === 'jbw')!;
    const wjb = req.routes.find(r => r.key === 'wjb')!;
    // Assert
    // The engine is told the top-ups, not the rate, so this has to be SGD
    // here. These are the figures on the issued invoice.
    expect(jbw.terminated).toEqual({
      count: 212,
      keptRevenue: 1065,
      halfFareSgd: 168.53,
    });
    expect(wjb.terminated.halfFareSgd).toBe(467.33);
  });

  it('takes the commercial terms from settings, never from the page', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const marketingSharePct = req.marketingSharePct;
    const infrastructure = req.infrastructure;
    const partners = req.partners;
    // Assert
    expect(marketingSharePct).toBe(50);
    expect(infrastructure).toBe(500);
    expect(partners).toEqual([
      { suffix: 'C', name: 'CLEON', roundingPreference: 'down' },
      { suffix: 'Z', name: 'ZOEY', roundingPreference: 'up' },
    ]);
  });

  it('carries the priority fees per route', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const perRoute = req.priority.perRoute;
    // Assert
    expect(perRoute).toEqual({
      jbw: { paid: 104, fee: 1040, free: 37 },
      wjb: { paid: 164, fee: 1640, free: 57 },
    });
  });

  it('never pins an override for a month being generated now', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const feeRateOverride = req.feeRateOverride;
    const wastedFeeOverride = req.wastedFeeOverride;
    // Assert
    // Both exist only to reproduce an already-issued document. Pinning one
    // here would make the engine print a figure it did not compute.
    expect(feeRateOverride).toBeNull();
    expect(wastedFeeOverride).toBeNull();
  });

  it('omits the recovery entirely when none is claimed', () => {
    // Arrange: `req` is assembled once for this block
    // Act
    const partnerRecovery = req.partnerRecovery;
    // Assert
    // null, not a zeroed object: the invoice prints the recovery section only
    // when it applies, and a zeroed one would add an empty section.
    expect(partnerRecovery).toBeNull();
  });

  it('applies the recovery rates from settings when a recovery is claimed', () => {
    // Arrange: inputs are inline
    // Act
    const withRecovery = assemblePreviewRequest({
      month: AUGUST,
      inputs: AUGUST_INPUTS,
      terms: TERMS,
      fares: AUGUST_FARES,
      manual: { ...emptyManualInputs(AUGUST_INPUTS), recovery: { freeBoosts: 0, tickets: 139 } },
      issueDate: '02-09-2026',
      dueDate: '16-09-2026',
      seq: '0801',
    });
    // Assert
    expect(withRecovery.partnerRecovery).toEqual({
      freeBoosts: 0,
      tickets: 139,
      perBoost: 10,
      perTicket: 3,
    });
  });

  it('defaults surcharge coverage to the tickets it has', () => {
    // Arrange: inputs are inline
    // Act
    const surchargeCoverage = emptyManualInputs(AUGUST_INPUTS).surchargeCoverage;
    // Assert
    // Coverage below 100% means the surcharge figures are UNDERSTATED and the
    // document says so. Defaulting to the ticket count claims full coverage,
    // which is true when the operator enters the lines from the same source.
    expect(surchargeCoverage).toEqual({
      withBreakdown: 5265,
      total: 5265,
    });
  });

  it('falls back to a zero fare rather than inventing one', () => {
    // Arrange: inputs are inline
    // Act
    // A missing fare is caught by blockingReasons; assembly must not paper
    // over it with a guess, because a guessed fare is a wrong payable that
    // looks right.
    const noFare = assemblePreviewRequest({
      month: AUGUST,
      inputs: AUGUST_INPUTS,
      terms: TERMS,
      fares: {},
      manual: emptyManualInputs(AUGUST_INPUTS),
      issueDate: '02-09-2026',
      dueDate: '16-09-2026',
      seq: '0801',
    });
    const allZero = noFare.routes.every(r => r.fareRm === 0);
    // Assert
    expect(allZero).toBe(true);
  });

  it('coerces manual figures typed as text into numbers', () => {
    // Arrange: inputs are inline
    // Act
    // The shadcn Input forwards type="number" through $$restProps, so Svelte
    // never applies its numeric coercion and every manual binding arrives
    // here as a string. Left alone these reach the server as "1200", and a
    // string in a money field is either a validation error or a wrong figure.
    const typed = assemblePreviewRequest({
      month: AUGUST,
      inputs: AUGUST_INPUTS,
      terms: TERMS,
      fares: AUGUST_FARES,
      manual: {
        ...emptyManualInputs(AUGUST_INPUTS),
        priorityKept: { amount: '470' as unknown as number, count: '47' as unknown as number },
        netTransfers: '-55' as unknown as number,
        promotional: { count: '3' as unknown as number, amount: '30.5' as unknown as number },
        duplicates: { count: '2' as unknown as number, refunded: '20' as unknown as number },
        recovery: { freeBoosts: '4' as unknown as number, tickets: '139' as unknown as number },
      },
      issueDate: '02-09-2026',
      dueDate: '16-09-2026',
      seq: '0801',
    });
    // Assert
    expect(typed.priority.keptOnCancelled).toBe(470);
    expect(typed.priority.keptOnCancelledCount).toBe(47);
    expect(typed.netTransfers).toBe(-55);
    expect(typed.promotional).toEqual({ count: 3, amount: 30.5 });
    expect(typed.duplicates).toEqual({ count: 2, refunded: 20 });
    expect(typed.partnerRecovery?.freeBoosts).toBe(4);
    expect(typed.partnerRecovery?.tickets).toBe(139);
  });

  it('reads an emptied box as zero rather than NaN', () => {
    // Arrange: inputs are inline
    // Act
    // Clearing a field leaves "" behind. Number("") is 0, but Number("-") --
    // which exists for as long as it takes to type a negative -- is NaN, and
    // NaN serialises to JSON null. The operator would get a validation error
    // naming a field they cannot see.
    const blanked = assemblePreviewRequest({
      month: AUGUST,
      inputs: AUGUST_INPUTS,
      terms: TERMS,
      fares: AUGUST_FARES,
      manual: {
        ...emptyManualInputs(AUGUST_INPUTS),
        netTransfers: '' as unknown as number,
        promotional: { count: '-' as unknown as number, amount: 'abc' as unknown as number },
      },
      issueDate: '02-09-2026',
      dueDate: '16-09-2026',
      seq: '0801',
    });
    // Assert
    expect(blanked.netTransfers).toBe(0);
    expect(blanked.promotional).toEqual({ count: 0, amount: 0 });
  });
});

describe('blockingReasons', () => {
  it('passes a complete month', () => {
    // Arrange: inputs are inline
    // Act
    const reasons = blockingReasons(AUGUST_INPUTS, TERMS, AUGUST_FARES);
    // Assert
    expect(reasons).toEqual([]);
  });

  it('refuses a month with no top-up data', () => {
    // Arrange: inputs are inline
    // Act
    // Every fare converts at this rate. A zero would report the entire KTMB
    // cost as nil and overstate profit by the whole ticket spend.
    const reasons = blockingReasons({ ...AUGUST_INPUTS, topups: { myr: 0, sgd: 0 } }, TERMS, AUGUST_FARES);
    // Assert
    expect(reasons).toContain('invoices.blocked.noTopups');
  });

  it('refuses a month with a missing fare', () => {
    // Arrange: inputs are inline
    // Act
    const reasons = blockingReasons(AUGUST_INPUTS, TERMS, { jbw: 5 });
    // Assert
    expect(reasons).toContain('invoices.blocked.noFare');
  });

  it('ignores a missing fare on a route that sold nothing', () => {
    // Arrange
    const quiet: InvoiceInputRowRes = {
      ...AUGUST_INPUTS,
      routes: [AUGUST_INPUTS.routes[0], { ...AUGUST_INPUTS.routes[1], tickets: 0, revenue: 0 }],
    };
    // Act
    const reasons = blockingReasons(quiet, TERMS, { jbw: 5 });
    // Assert
    expect(reasons).toEqual([]);
  });

  it('refuses when the terms are not configured', () => {
    // Arrange: inputs are inline
    // Act
    const reasons = blockingReasons(AUGUST_INPUTS, null, AUGUST_FARES);
    // Assert
    expect(reasons).toContain('invoices.blocked.noTerms');
  });

  it('refuses when there is nobody to pay', () => {
    // Arrange: inputs are inline
    // Act
    const reasons = blockingReasons(AUGUST_INPUTS, { ...TERMS, partners: [] }, AUGUST_FARES);
    // Assert
    expect(reasons).toContain('invoices.blocked.noPartners');
  });

  it('refuses an empty month', () => {
    // Arrange
    const empty: InvoiceInputRowRes = {
      ...AUGUST_INPUTS,
      routes: AUGUST_INPUTS.routes.map(r => ({ ...r, tickets: 0, revenue: 0 })),
    };
    // Act
    const reasons = blockingReasons(empty, TERMS, AUGUST_FARES);
    // Assert
    expect(reasons).toContain('invoices.blocked.noTickets');
  });

  // One round trip per problem is how an operator gives up and edits JSON by
  // hand again.
  it('reports every problem at once', () => {
    // Arrange: inputs are inline
    // Act
    const reasons = blockingReasons({ ...AUGUST_INPUTS, topups: { myr: 0, sgd: 0 } }, null, {});
    // Assert
    expect(reasons).toEqual(
      expect.arrayContaining(['invoices.blocked.noTopups', 'invoices.blocked.noTerms', 'invoices.blocked.noFare']),
    );
  });
});

describe('payableTotal', () => {
  it('sums what the partners are actually transferred', () => {
    // Arrange
    // August: 9,159.38 each, which is what was paid.
    const computed = {
      result: {
        shares: [
          {
            name: 'CLEON',
            suffix: 'C',
            roundingPreference: 'down',
            pct: 25,
            earned: 9367.88,
            advance: 208.5,
            amount: 9159.38,
          },
          {
            name: 'ZOEY',
            suffix: 'Z',
            roundingPreference: 'up',
            pct: 25,
            earned: 9367.88,
            advance: 208.5,
            amount: 9159.38,
          },
        ],
      },
    } as InvoiceComputedRes;
    // Act
    const total = payableTotal(computed);
    // Assert
    expect(total).toBe(18318.76);
  });
});

describe('byMonthDescending', () => {
  const row = (periodMonth: string, seq: string): InvoiceSummaryRes => ({
    id: seq,
    periodMonth,
    seq,
    status: 'issued',
    ticketBasis: 'statusToday',
    engineVersion: 1,
    issueDate: '02-09-2026',
    dueDate: '16-09-2026',
    netProfit: 0,
    poolTotal: 0,
    createdAt: '2026-09-02T00:00:00Z',
    issuedAt: null,
  });

  it('puts the newest month first', () => {
    // Arrange
    const unsorted = [row('01-06-2026', '0601'), row('01-08-2026', '0801'), row('01-07-2026', '0701')];
    // Act
    const sorted = unsorted.sort(byMonthDescending);
    const seqs = sorted.map(r => r.seq);
    // Assert
    expect(seqs).toEqual(['0801', '0701', '0601']);
  });

  it('sorts across a year boundary by year, not month number', () => {
    // Arrange
    const unsorted = [row('01-01-2027', '0101'), row('01-12-2026', '1201')];
    // Act
    const sorted = unsorted.sort(byMonthDescending);
    const seqs = sorted.map(r => r.seq);
    // Assert
    expect(seqs).toEqual(['0101', '1201']);
  });

  it('puts a re-issue above the original for the same month', () => {
    // Arrange
    const unsorted = [row('01-08-2026', '0801'), row('01-08-2026', '0802')];
    // Act
    const sorted = unsorted.sort(byMonthDescending);
    const seqs = sorted.map(r => r.seq);
    // Assert
    expect(seqs).toEqual(['0802', '0801']);
  });
});

// ---- the month picker -----------------------------------------------------

describe('defaultMonth', () => {
  // The current month is never the answer. Its gateway fees have not finished
  // posting and its bookings are still moving, so invoicing it would settle a
  // figure that is still changing.
  it('is the month before today', () => {
    // Arrange
    const today = { year: 2026, month: 9 };
    // Act
    const month = defaultMonth(today);
    // Assert
    expect(month).toEqual({ year: 2026, month: 8 });
  });

  it('walks back into the previous year in January', () => {
    // Arrange
    const january = { year: 2027, month: 1 };
    // Act
    const month = defaultMonth(january);
    // Assert
    expect(month).toEqual({ year: 2026, month: 12 });
  });
});

describe('recentMonths', () => {
  it('counts backwards from the given month, newest first', () => {
    // Arrange
    const august = { year: 2026, month: 8 };
    // Act
    const months = recentMonths(august, 3);
    // Assert
    expect(months).toEqual([
      { year: 2026, month: 8 },
      { year: 2026, month: 7 },
      { year: 2026, month: 6 },
    ]);
  });

  it('crosses the year boundary without producing a month zero', () => {
    // Arrange
    const february = { year: 2026, month: 2 };
    // Act
    const months = recentMonths(february, 4);
    const allRealMonths = months.every(m => m.month >= 1 && m.month <= 12);
    // Assert
    expect(months).toEqual([
      { year: 2026, month: 2 },
      { year: 2026, month: 1 },
      { year: 2025, month: 12 },
      { year: 2025, month: 11 },
    ]);
    expect(allRealMonths).toBe(true);
  });

  // Every entry is a picker option keyed by monthParam, so a duplicate would
  // be a duplicate key and a repeated month in the list.
  it('produces a full run of distinct months', () => {
    // Arrange
    const august = { year: 2026, month: 8 };
    // Act
    const months = recentMonths(august, 18);
    const distinctMonths = new Set(months.map(monthParam)).size;
    // Assert
    expect(months).toHaveLength(18);
    expect(distinctMonths).toBe(18);
  });
});

describe('statusVariant', () => {
  it('marks a void invoice destructively and a draft quietly', () => {
    // Arrange: inputs are inline
    // Act
    const issued = statusVariant('issued');
    const voided = statusVariant('void');
    const draft = statusVariant('draft');
    // Assert
    expect(issued).toBe('default');
    expect(voided).toBe('destructive');
    expect(draft).toBe('secondary');
  });

  // An unknown status must not read as issued: the badge is how an operator
  // decides whether a month is settled.
  it('does not present an unrecognised status as issued', () => {
    // Arrange
    const status = 'something_new';
    // Act
    const variant = statusVariant(status);
    // Assert
    expect(variant).toBe('secondary');
  });
});

describe('settings form', () => {
  const today = { year: 2026, month: 10, day: 8 };
  const live: InvoiceTermsRes = {
    marketingSharePct: 40,
    infrastructure: 600,
    recoveryPerBoost: 12,
    recoveryPerTicket: 4,
    partners: [{ suffix: 'C', name: 'CLEON', roundingPreference: 'down' }],
  };

  const validTerms = (over: Partial<SettingsForm> = {}): SettingsForm => ({
    marketingSharePct: '50',
    infrastructure: '500',
    recoveryPerBoost: '10',
    recoveryPerTicket: '3',
    effectiveDate: '',
    ...over,
  });

  const validPartner = (over: Partial<PartnerForm> = {}): PartnerForm => ({
    suffix: 'Z',
    name: 'ZOEY',
    roundingPreference: 'up',
    active: true,
    position: '1',
    effectiveDate: '',
    ...over,
  });

  // The terms the issued June–August invoices used (invoices/data/2026-08.json).
  it('suggests the issued invoices terms when none are in force', () => {
    // Arrange: inputs are inline
    // Act
    const { form, suggested } = settingsFormFrom(null);
    // Assert
    expect(suggested).toBe(true);
    expect(form).toEqual({
      marketingSharePct: 50,
      infrastructure: 500,
      recoveryPerBoost: 10,
      recoveryPerTicket: 3,
      effectiveDate: '',
    });
  });

  it('starts from the terms in force once there are some', () => {
    // Arrange: `live` is the terms-in-force fixture for this block
    // Act
    const { form, suggested } = settingsFormFrom(live);
    // Assert
    expect(suggested).toBe(false);
    expect(form.marketingSharePct).toBe(40);
    expect(form.infrastructure).toBe(600);
  });

  it('suggests each issued-invoice partner in turn, then a blank row', () => {
    // Arrange
    const both = { ...live, partners: [...live.partners, { suffix: 'Z', name: 'ZOEY', roundingPreference: 'up' }] };
    // Act
    const noneForm = partnerFormFrom(null).form;
    const liveForm = partnerFormFrom(live).form;
    const { form, suggested } = partnerFormFrom(both);
    // Assert
    expect(noneForm).toMatchObject({
      suffix: 'C',
      name: 'CLEON',
      roundingPreference: 'down',
      position: 0,
    });
    expect(liveForm).toMatchObject({
      suffix: 'Z',
      name: 'ZOEY',
      roundingPreference: 'up',
      position: 1,
    });
    expect(suggested).toBe(false);
    expect(form).toMatchObject({ suffix: '', name: '', position: 2, active: true });
  });

  it('knows an existing suffix is an update, case-insensitively', () => {
    // Arrange: `live` is the terms-in-force fixture for this block
    // Act
    const paddedLowercase = partnerExists(live, ' c ');
    const absent = partnerExists(live, 'Z');
    const noTerms = partnerExists(null, 'C');
    const blank = partnerExists(live, '');
    // Assert
    expect(paddedLowercase).toBe(true);
    expect(absent).toBe(false);
    expect(noTerms).toBe(false);
    expect(blank).toBe(false);
  });

  // String bindings from the shadcn Input must reach the wire as numbers.
  it('coerces string inputs to numbers and sends a blank date as immediate', () => {
    // Arrange
    const form = validTerms();
    // Act
    const request = assembleSettingsRequest(form);
    // Assert
    expect(request).toEqual({
      marketingSharePct: 50,
      infrastructure: 500,
      recoveryPerBoost: 10,
      recoveryPerTicket: 3,
      effectiveAt: null,
    });
  });

  it('sends an effective date as midnight Singapore time in UTC', () => {
    // Arrange
    const effectiveDate = '01-11-2026';
    // Act
    const param = effectiveAtParam(effectiveDate);
    const requestEffectiveAt = assembleSettingsRequest(validTerms({ effectiveDate })).effectiveAt;
    const isoParam = effectiveAtParam('2026-11-01');
    // Assert
    expect(param).toBe('2026-10-31T16:00:00.000Z');
    expect(requestEffectiveAt).toBe('2026-10-31T16:00:00.000Z');
    expect(isoParam).toBeNull();
  });

  it('upper-cases and trims the partner suffix and name', () => {
    // Arrange
    const form = validPartner({ suffix: ' z ', name: ' ZOEY ', position: '3' });
    // Act
    const request = assemblePartnerRequest(form);
    // Assert
    expect(request).toEqual({
      suffix: 'Z',
      name: 'ZOEY',
      roundingPreference: 'up',
      active: true,
      position: 3,
      effectiveAt: null,
    });
  });

  it('accepts valid terms and partners', () => {
    // Arrange: inputs are inline
    // Act
    const termErrors = settingsErrors(validTerms(), today);
    const datedTermErrors = settingsErrors(validTerms({ effectiveDate: '09-10-2026' }), today);
    const partnerFormErrors = partnerErrors(validPartner(), today);
    // Assert
    expect(termErrors).toEqual([]);
    expect(datedTermErrors).toEqual([]);
    expect(partnerFormErrors).toEqual([]);
  });

  // Blank must not pass as zero: a blank share would pay nobody.
  it('rejects blank and out-of-range terms, every reason at once', () => {
    // Arrange
    const blank: SettingsForm = {
      marketingSharePct: '',
      infrastructure: '-1',
      recoveryPerBoost: 'abc',
      recoveryPerTicket: '',
      effectiveDate: '',
    };
    // Act
    const blankErrors = settingsErrors(blank, today);
    const outOfRangeErrors = settingsErrors(validTerms({ marketingSharePct: '100.5' }), today);
    const atLimitErrors = settingsErrors(validTerms({ marketingSharePct: 100 }), today);
    // Assert
    expect(blankErrors).toEqual([
      'invoices.settings.errors.share',
      'invoices.settings.errors.infrastructure',
      'invoices.settings.errors.recoveryPerBoost',
      'invoices.settings.errors.recoveryPerTicket',
    ]);
    expect(outOfRangeErrors).toEqual(['invoices.settings.errors.share']);
    expect(atLimitErrors).toEqual([]);
  });

  it('refuses a malformed, impossible or non-future effective date', () => {
    // Arrange: inputs are inline
    // Act
    const isoErrors = settingsErrors(validTerms({ effectiveDate: '2026-11-01' }), today);
    const impossibleErrors = settingsErrors(validTerms({ effectiveDate: '31-02-2027' }), today);
    const todayErrors = settingsErrors(validTerms({ effectiveDate: '08-10-2026' }), today);
    const pastErrors = settingsErrors(validTerms({ effectiveDate: '01-01-2026' }), today);
    // Assert
    expect(isoErrors).toEqual(['invoices.settings.errors.effectiveDate']);
    expect(impossibleErrors).toEqual(['invoices.settings.errors.effectiveDate']);
    expect(todayErrors).toEqual(['invoices.settings.errors.effectivePast']);
    expect(pastErrors).toEqual(['invoices.settings.errors.effectivePast']);
  });

  it('mirrors zincs partner validator', () => {
    // Arrange: inputs are inline
    // Act
    const allWrongErrors = partnerErrors(
      validPartner({ suffix: '', name: '', roundingPreference: 'sideways', position: '-1' }),
      today,
    );
    const tooLongSuffixErrors = partnerErrors(validPartner({ suffix: 'TOOLONGXX' }), today);
    const fractionalPositionErrors = partnerErrors(validPartner({ position: '1.5' }), today);
    const blankPositionErrors = partnerErrors(validPartner({ position: '' }), today);
    // Assert
    expect(allWrongErrors).toEqual([
      'invoices.settings.errors.suffix',
      'invoices.settings.errors.name',
      'invoices.settings.errors.rounding',
      'invoices.settings.errors.position',
    ]);
    expect(tooLongSuffixErrors).toEqual(['invoices.settings.errors.suffix']);
    expect(fractionalPositionErrors).toEqual(['invoices.settings.errors.position']);
    expect(blankPositionErrors).toEqual(['invoices.settings.errors.position']);
  });
});

describe('KTMB fare form', () => {
  const form = (over: Partial<KtmbFareForm> = {}): KtmbFareForm => ({
    direction: 'both',
    cost: '16.15',
    effectiveDate: '',
    ...over,
  });

  it('starts empty, for both directions, effective now', () => {
    // Arrange: inputs are inline
    // Act
    const empty = emptyKtmbFareForm();
    const blankErrors = ktmbFareErrors(emptyKtmbFareForm());
    // Assert
    expect(empty).toEqual({ direction: 'both', cost: '', effectiveDate: '' });
    // a blank fare must not be submittable as RM 0
    expect(blankErrors).toEqual(['invoices.fare.errors.cost']);
  });

  it('accepts a past date — the fare is entered after the month it applied to', () => {
    // Arrange: inputs are inline
    // Act
    const septemberErrors = ktmbFareErrors(form({ effectiveDate: '01-09-2026' }));
    const juneErrors = ktmbFareErrors(form({ effectiveDate: '01-06-2026' }));
    // Assert
    expect(septemberErrors).toEqual([]);
    expect(juneErrors).toEqual([]);
  });

  it('accepts a future date and blank for now', () => {
    // Arrange: inputs are inline
    // Act
    const futureErrors = ktmbFareErrors(form({ effectiveDate: '01-01-2027' }));
    const blankErrors = ktmbFareErrors(form({ effectiveDate: '  ' }));
    // Assert
    expect(futureErrors).toEqual([]);
    expect(blankErrors).toEqual([]);
  });

  it('rejects a date that is not a real dd-mm-yyyy day', () => {
    // Arrange: inputs are inline
    // Act
    const isoErrors = ktmbFareErrors(form({ effectiveDate: '2026-09-01' }));
    const impossibleErrors = ktmbFareErrors(form({ effectiveDate: '31-09-2026' }));
    // Assert
    expect(isoErrors).toEqual(['invoices.settings.errors.effectiveDate']);
    expect(impossibleErrors).toEqual(['invoices.settings.errors.effectiveDate']);
  });

  it('mirrors zinc’s 0–10,000 range, and allows a deliberate zero', () => {
    // Arrange: inputs are inline
    // Act
    const zeroErrors = ktmbFareErrors(form({ cost: '0' }));
    const maxErrors = ktmbFareErrors(form({ cost: '10000' }));
    const negativeErrors = ktmbFareErrors(form({ cost: '-1' }));
    const overMaxErrors = ktmbFareErrors(form({ cost: '10000.01' }));
    const textErrors = ktmbFareErrors(form({ cost: 'abc' }));
    // Assert
    expect(zeroErrors).toEqual([]);
    expect(maxErrors).toEqual([]);
    expect(negativeErrors).toEqual(['invoices.fare.errors.cost']);
    expect(overMaxErrors).toEqual(['invoices.fare.errors.cost']);
    expect(textErrors).toEqual(['invoices.fare.errors.cost']);
  });

  it('rejects an unknown direction', () => {
    // Arrange
    const sideways = form({ direction: 'Sideways' as KtmbFareForm['direction'] });
    // Act
    const errors = ktmbFareErrors(sideways);
    // Assert
    expect(errors).toEqual(['invoices.fare.errors.direction']);
  });

  it('posts two rows for both directions at the same fare and instant', () => {
    // Arrange
    const dated = form({ effectiveDate: '01-09-2026' });
    // Act
    const requests = assembleKtmbFareRequests(dated);
    // Assert
    // 01-09-2026 midnight SGT = 31 Aug 16:00 UTC
    expect(requests).toEqual([
      { direction: 'JToW', cost: 16.15, effectiveAt: '2026-08-31T16:00:00.000Z' },
      { direction: 'WToJ', cost: 16.15, effectiveAt: '2026-08-31T16:00:00.000Z' },
    ]);
  });

  it('posts one row for a single direction, effective now when blank', () => {
    // Arrange: inputs are inline
    // Act
    const jToWRequests = assembleKtmbFareRequests(form({ direction: 'JToW', cost: '5' }));
    const wToJRequests = assembleKtmbFareRequests(form({ direction: 'WToJ' }));
    // Assert
    // the string binding must leave as a number, not "5"
    expect(jToWRequests).toEqual([{ direction: 'JToW', cost: 5, effectiveAt: null }]);
    expect(wToJRequests).toEqual([{ direction: 'WToJ', cost: 16.15, effectiveAt: null }]);
  });

  it('maps booking directions onto the invoice route keys', () => {
    // Arrange: inputs are inline
    // Act
    const jToWKey = routeKeyOf('JToW');
    const wToJKey = routeKeyOf('WToJ');
    // Assert
    expect(jToWKey).toBe('jbw');
    expect(wToJKey).toBe('wjb');
  });
});

describe('ktmbFareHistory', () => {
  const now = new Date('2026-10-09T04:00:00Z');
  const row = (
    id: string,
    direction: string,
    cost: number,
    effectiveAt: string,
    createdAt = effectiveAt,
  ): KtmbCostChangeRes => ({
    id,
    direction,
    cost,
    effectiveAt,
    createdAt,
  });

  it('lists every change newest effective first, labelling where each stands', () => {
    // Arrange
    const rows = [
      row('a', 'JToW', 17.5, '2026-05-31T16:00:00Z'),
      row('b', 'JToW', 16.05, '2026-06-30T16:00:00Z'),
      row('c', 'WToJ', 16.15, '2026-07-31T16:00:00Z'),
      row('d', 'JToW', 18, '2026-12-31T16:00:00Z'),
    ];
    // Act
    const history = ktmbFareHistory(rows, now);
    const labelled = history.map(r => [r.id, r.status]);
    // Assert
    expect(labelled).toEqual([
      ['d', 'upcoming'],
      ['c', 'current'],
      ['b', 'current'],
      ['a', 'superseded'],
    ]);
  });

  it('treats a same-date correction as replacing the earlier entry', () => {
    // Arrange
    // same effective instant: the newest entry wins, matching zinc
    const rows = [
      row('typo', 'WToJ', 1.615, '2026-08-31T16:00:00Z', '2026-10-01T00:00:00Z'),
      row('fix', 'WToJ', 16.15, '2026-08-31T16:00:00Z', '2026-10-02T00:00:00Z'),
    ];
    // Act
    const history = ktmbFareHistory(rows, now);
    const labelled = history.map(r => [r.id, r.status]);
    // Assert
    expect(labelled).toEqual([
      ['fix', 'current'],
      ['typo', 'superseded'],
    ]);
  });

  it('marks a queued row corrected at the same future instant as replaced', () => {
    // Arrange
    const rows = [
      row('old', 'JToW', 1.8, '2026-12-31T16:00:00Z', '2026-10-01T00:00:00Z'),
      row('new', 'JToW', 18, '2026-12-31T16:00:00Z', '2026-10-02T00:00:00Z'),
      row('other', 'WToJ', 17, '2026-12-31T16:00:00Z', '2026-10-01T00:00:00Z'),
    ];
    // Act
    const history = ktmbFareHistory(rows, now);
    const labelled = history.map(r => [r.id, r.status]);
    // Assert
    expect(labelled).toEqual([
      ['new', 'upcoming'],
      ['other', 'upcoming'],
      ['old', 'superseded'],
    ]);
  });

  it('is empty when nothing was ever entered', () => {
    // Arrange: inputs are inline
    // Act
    const history = ktmbFareHistory([], now);
    // Assert
    expect(history).toEqual([]);
  });
});

describe('measured fare display', () => {
  const route = (over: Partial<InvoiceInputRouteRes> = {}): InvoiceInputRouteRes => ({
    ...AUGUST_INPUTS.routes[1],
    ...over,
  });

  it('names the ticket count a measured fare was averaged over', () => {
    // Arrange
    const measured = route({ ktmbFare: 16.22, ktmbFareSource: 'measured', pricedTickets: 2450 });
    // Act
    const note = fareNote(measured, true);
    // Assert
    expect(note).toEqual({
      key: 'invoices.gathered.fareMeasured',
      values: { count: 2450 },
    });
  });

  it('says an override was set manually', () => {
    // Arrange: inputs are inline
    // Act
    const closedKey = fareNote(route({ ktmbFare: 16.5, ktmbFareSource: 'override' }), true)?.key;
    const openKey = fareNote(route({ ktmbFare: 16.5, ktmbFareSource: 'override' }), false)?.key;
    // Assert
    expect(closedKey).toBe('invoices.gathered.fareOverride');
    // an override applies to an open month too
    expect(openKey).toBe('invoices.gathered.fareOverride');
  });

  it('explains why a fare is missing', () => {
    // Arrange: inputs are inline
    // Act
    // open month: wait for it to close
    const openMonthKey = fareNote(route({ ktmbFare: null, ktmbFareSource: null, pricedTickets: 876 }), false)?.key;
    // closed, some priced but below 99%
    const lowCoverageKey = fareNote(route({ ktmbFare: null, ktmbFareSource: null, pricedTickets: 100 }), true)?.key;
    // closed, nothing recorded
    const noneKey = fareNote(route({ ktmbFare: null, ktmbFareSource: null, pricedTickets: 0 }), true)?.key;
    // no tickets: nothing to say
    const noTicketsNote = fareNote(route({ tickets: 0, ktmbFare: null }), true);
    // Assert
    expect(openMonthKey).toBe('invoices.gathered.fareOpenMonth');
    expect(lowCoverageKey).toBe('invoices.gathered.fareLowCoverage');
    expect(noneKey).toBe('invoices.gathered.fareNone');
    expect(noTicketsNote).toBeNull();
  });

  it('shows coverage to one decimal, rounding down so 98.96% never reads as 99%', () => {
    // Arrange: inputs are inline
    // Act
    const full = coveragePct(route({ pricedCoverage: 1 }));
    const partial = coveragePct(route({ pricedCoverage: 0.98983 }));
    const unpriced = coveragePct(route({ pricedCoverage: null }));
    const unknown = coveragePct(route({}));
    // Assert
    expect(full).toBe(100);
    expect(partial).toBe(98.9);
    expect(unpriced).toBeNull();
    expect(unknown).toBeNull();
  });

  it('a measured fare unblocks the month', () => {
    // Arrange
    const sep: InvoiceInputRowRes = {
      ...AUGUST_INPUTS,
      routes: [
        { ...AUGUST_INPUTS.routes[0], ktmbFare: 5, ktmbFareSource: 'measured' },
        { ...AUGUST_INPUTS.routes[1], ktmbFare: 16.22, ktmbFareSource: 'measured' },
      ],
    };
    // Act
    const reasons = blockingReasons(sep, TERMS, faresFromInputs(sep));
    // Assert
    expect(reasons).toEqual([]);
  });
});

describe('monthClosed', () => {
  const sep = { year: 2026, month: 9 };

  it('closes at midnight Singapore time on the 1st of the next month', () => {
    // Arrange: `sep` is the month under test, built once for this block
    // Act
    const beforeMidnight = monthClosed(sep, new Date('2026-09-30T15:59:59Z'));
    const atMidnight = monthClosed(sep, new Date('2026-09-30T16:00:00Z'));
    // Assert
    // 1 Oct 00:00 SGT = 30 Sep 16:00 UTC
    expect(beforeMidnight).toBe(false);
    expect(atMidnight).toBe(true);
  });

  it('handles December rolling into the next year', () => {
    // Arrange
    const december = { year: 2026, month: 12 };
    // Act
    const beforeMidnight = monthClosed(december, new Date('2026-12-31T15:59:59Z'));
    const atMidnight = monthClosed(december, new Date('2026-12-31T16:00:00Z'));
    // Assert
    expect(beforeMidnight).toBe(false);
    expect(atMidnight).toBe(true);
  });
});

describe('terms halves', () => {
  const termsRow = {
    id: 't',
    marketingSharePct: 50,
    infrastructure: 500,
    recoveryPerBoost: 10,
    recoveryPerTicket: 3,
    effectiveAt: '2026-10-09T23:01:43Z',
    createdAt: '2026-10-09T23:01:43Z',
  };
  const settings = (over: Partial<InvoiceSettingsRes>): InvoiceSettingsRes => ({
    current: null,
    upcoming: [],
    upcomingPartners: [],
    ...over,
  });

  // production on 10 Oct 2026: four terms rows saved, no partner
  it('names the missing partner rather than the saved terms', () => {
    // Arrange
    const s = settings({ currentSettings: termsRow, currentPartners: [] });
    // Act
    const reasons = termsReasons(null, s);
    const blocking = blockingReasons(AUGUST_INPUTS, null, AUGUST_FARES, s);
    // Assert
    expect(reasons).toEqual(['invoices.blocked.noPartners']);
    expect(blocking).toEqual(['invoices.blocked.noPartners']);
  });

  it('names the missing terms when only partners exist', () => {
    // Arrange
    const s = settings({ currentSettings: null, currentPartners: TERMS.partners });
    // Act
    const reasons = termsReasons(null, s);
    // Assert
    expect(reasons).toEqual(['invoices.blocked.noTerms']);
  });

  it('names both when nothing is configured', () => {
    // Arrange
    const s = settings({ currentSettings: null, currentPartners: [] });
    // Act
    const reasons = termsReasons(null, s);
    // Assert
    expect(reasons).toEqual(['invoices.blocked.noTerms', 'invoices.blocked.noPartners']);
  });

  it('falls back to noTerms against a zinc without the halves', () => {
    // Arrange
    const s = settings({});
    // Act
    const withoutHalves = termsReasons(null, s);
    const withoutSettings = termsReasons(null, null);
    // Assert
    expect(withoutHalves).toEqual(['invoices.blocked.noTerms']);
    expect(withoutSettings).toEqual(['invoices.blocked.noTerms']);
  });

  it('passes once both are in force', () => {
    // Arrange
    const s = settings({ current: TERMS });
    // Act
    const reasons = termsReasons(TERMS, s);
    // Assert
    expect(reasons).toEqual([]);
  });

  it('seeds the forms from the saved half, not the suggestion', () => {
    // Arrange
    const halves = settingsHalves(
      settings({ currentSettings: { ...termsRow, infrastructure: 650 }, currentPartners: [] }),
    );
    // Act
    const { form, suggested } = settingsFormFrom(halves.terms);
    const partnerSuffix = partnerFormFrom(halves.partners).form.suffix;
    // Assert
    expect(suggested).toBe(false);
    expect(form.infrastructure).toBe(650);
    // no partner yet: the partner form still suggests CLEON first
    expect(partnerSuffix).toBe('C');
  });

  it('suggests the next partner once one is in force', () => {
    // Arrange
    const halves = settingsHalves(
      settings({
        currentSettings: termsRow,
        currentPartners: [{ suffix: 'C', name: 'CLEON', roundingPreference: 'down' }],
      }),
    );
    // Act
    const suffix = partnerFormFrom(halves.partners).form.suffix;
    // Assert
    expect(suffix).toBe('Z');
  });
});
