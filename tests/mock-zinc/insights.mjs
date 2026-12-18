import { users } from './_shared.mjs';
import { emailFor } from './pii.mjs';

/**
 * Insights fixtures only. Never forwards to zinc, KTMB or a payment gateway.
 * The partner list and candidate pool are views of the shared user directory
 * (_shared.mjs), which admin-ops-users.mjs serves for GET /api/v1/User, so the
 * two page groups never fight over that route.
 */
export function makeRoutes({ json, problem, body, USER_ID }) {
  const isPartner = u => u.extraRoles.includes('partner');
  const slim = u => ({ id: u.id, username: u.username, email: emailFor(u.id, u.email), extraRoles: u.extraRoles });
  const milestones = [{ id: 'milestone-1', date: '01-11-2026', label: 'Autumn release' }];
  const fareHistory = [
    {
      id: 'fare-jtow',
      direction: 'JToW',
      cost: 5,
      effectiveAt: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'fare-wtoj',
      direction: 'WToJ',
      cost: 5,
      effectiveAt: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];
  const fx = { rate: 0.3, effectiveAt: '2026-01-01T00:00:00Z', createdAt: '2026-01-01T00:00:00Z' };
  const settings = {
    current: {
      marketingSharePct: 50,
      infrastructure: 50,
      recoveryPerBoost: 10,
      recoveryPerTicket: 3,
      partners: [
        { suffix: 'C', name: 'CLEON', roundingPreference: 'down' },
        { suffix: 'Z', name: 'ZOEY', roundingPreference: 'up' },
      ],
    },
    currentSettings: {
      id: 'terms-1',
      marketingSharePct: 50,
      infrastructure: 50,
      recoveryPerBoost: 10,
      recoveryPerTicket: 3,
      effectiveAt: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-01T00:00:00Z',
    },
    upcoming: [],
    upcomingPartners: [],
  };
  const stored = [];
  const date = q => q.get('Before') ?? q.get('before') ?? '13-12-2026';
  const month = q => date(q).slice(3);
  const terminal = q => ({
    month: month(q),
    deposits: 1200,
    paymentFees: 36,
    gwRate: 0.03,
    completed: { count: 100, collected: 1000, ktmbCost: 180, withActual: 98 },
    terminated: { count: 4, kept: 20, ktmbCostNet: 6, withExactRefund: 3 },
    withdrawals: { count: 5, gross: 100, feeIncome: 4, payoutFees: 2 },
    infrastructure: { amount: 50, days: 13, daysInMonth: 31, source: 'settings' },
  });
  const analysis = q => ({
    rows: [
      { date: date(q), direction: 'WToJ', time: '09:30:00', ticketsCompleted: 60, grossRevenue: 600, ktmbCost: 108 },
      { date: date(q), direction: 'JToW', time: '18:00:00', ticketsCompleted: 40, grossRevenue: 400, ktmbCost: 72 },
    ],
    summary: {
      totalTickets: 100,
      totalGross: 1000,
      totalKtmbCost: 180,
      deposits: { count: 40, captured: 1200 },
      internalFees: { deposit: 0, withdrawal: 4, priority: 30, termination: 20 },
      gatewayFees: { payments: 36, payouts: 2, coverage: { paymentsWithFee: 38, paymentsTotal: 40 } },
      byDirection: [
        { direction: 'WToJ', tickets: 60, gross: 600, ktmbCost: 108 },
        { direction: 'JToW', tickets: 40, gross: 400, ktmbCost: 72 },
      ],
      ktmbActualCoverage: { withActual: 98, total: 100 },
    },
    monthly: [
      {
        month: month(q),
        gross: 1000,
        ktmbCost: 180,
        gatewayPaymentFees: 36,
        gatewayPayoutFees: 2,
        internalFees: 54,
        net: 782,
        byDirection: [
          { direction: 'WToJ', tickets: 60, gross: 600, ktmbCost: 108 },
          { direction: 'JToW', tickets: 40, gross: 400, ktmbCost: 72 },
        ],
      },
    ],
    components: [
      { kind: 'policy', name: 'Peak hours', timesApplied: 20, totalDelta: 40 },
      { kind: 'discount', name: 'Early bird', timesApplied: 10, totalDelta: -12 },
    ],
    componentsCoverage: { withBreakdown: 90, total: 100 },
  });
  function inputs(selected) {
    return {
      month: selected,
      grossDeposits: 1200,
      fees: { gateway: 36, paymentMethod: 0 },
      refundFeesExcluded: 0,
      routes: [
        {
          key: 'jbw',
          direction: 0,
          tickets: 40,
          revenue: 400,
          terminated: { count: 1, keptRevenue: 5 },
          priority: { paid: 2, fee: 20, free: 1 },
          ktmbFare: 5,
          ktmbFareSource: 'override',
          measuredFare: 5,
          pricedTickets: 40,
          pricedCoverage: 1,
        },
        {
          key: 'wjb',
          direction: 1,
          tickets: 60,
          revenue: 600,
          terminated: { count: 3, keptRevenue: 15 },
          priority: { paid: 1, fee: 10, free: 0 },
          ktmbFare: 5,
          ktmbFareSource: 'measured',
          measuredFare: 5,
          pricedTickets: 60,
          pricedCoverage: 1,
        },
      ],
      withdrawals: { count: 5, total: 100, income: 4, withFee: 5 },
      topups: { myr: 3000, sgd: 900 },
    };
  }
  function computed(b) {
    const revenue = b.routes.reduce((s, r) => s + r.revenue, 0);
    const tickets = b.routes.reduce((s, r) => s + r.tickets, 0);
    const rate = 0.3;
    const fares = b.routes.reduce((s, r) => s + r.tickets * r.fareRm, 0);
    const contribution = revenue - fares * rate - 36;
    const net = contribution - b.infrastructure;
    return {
      fx: { totalFundedRm: 3000, totalFundedSgd: 900, fxRate: rate, fxRatePrinted: rate },
      fee: { totalPaymentFees: 36, feeRatePct: 3 },
      routes: [],
      totals: {
        tickets,
        revenue,
        pricePerTicket: revenue / tickets,
        ticketFaresRm: fares,
        ticketFaresSgd: fares * rate,
        processingFee: 36,
        directCost: fares * rate + 36,
        contribution,
        totalMarginPct: (net / revenue) * 100,
      },
      adjustments: {
        terminatedNet: 0,
        terminatedCount: 4,
        wastedFee: 0,
        wastedFeeComputed: 0,
        infrastructure: b.infrastructure,
      },
      ancillary: {
        priority: { gross: 30, feeCost: 0.9, net: 29.1, paid: 3, free: 1, kept: 0, keptCount: 0 },
        surcharge: { gross: 40, discounts: -12, coverage: { withBreakdown: 90, total: 100 }, coveragePct: 90 },
        withdrawalFee: { income: 4, withFee: 5, count: 5 },
        promotional: 0,
        netTransfers: 0,
        duplicates: { count: 0, refunded: 0 },
        total: 61.1,
      },
      recovery: {
        freeBoosts: 0,
        tickets: 0,
        perBoost: 10,
        perTicket: 3,
        boosts: 0,
        ticketsAmount: 0,
        total: 0,
        applies: false,
      },
      result: {
        netProfit: net,
        netMarginPct: (net / revenue) * 100,
        shareBase: net,
        marketingSharePool: net * 0.5,
        shares: b.partners.map(p => ({ ...p, pct: 25, earned: net / 4, advance: 0, amount: Math.round(net / 4) })),
      },
    };
  }
  const routes = [
    ['GET', /^\/api\/v1\/User\/partners$/, res => json(res, 200, users.filter(isPartner).map(slim))],
    [
      'GET',
      /^\/api\/v1\/User\/([^/]+)\/pnl$/,
      (res, _, q) =>
        json(res, 200, [
          {
            month: month(q),
            bookings: 100,
            collected: 600,
            boostCount: 10,
            boostAmount: 50,
            distinctPassengers: 40,
            ktmbCost: 180,
            deposits: 1200,
            withdrawalGross: 100,
            withdrawalFeeIncome: 4,
          },
        ]),
    ],
    [
      'POST',
      /^\/api\/v1\/User\/([^/]+)\/roles\/partner$/,
      (res, [id]) => {
        const user = users.find(p => p.id === id);
        if (user && !isPartner(user)) user.extraRoles = [...user.extraRoles, 'partner'];
        json(res, 200, {});
      },
    ],
    [
      'DELETE',
      /^\/api\/v1\/User\/([^/]+)\/roles\/partner$/,
      (res, [id]) => {
        const user = users.find(p => p.id === id);
        if (user) user.extraRoles = user.extraRoles.filter(r => r !== 'partner');
        json(res, 200, {});
      },
    ],
    ['GET', /^\/api\/v1\/Milestone$/, res => json(res, 200, milestones)],
    [
      'POST',
      /^\/api\/v1\/Milestone$/,
      async (res, _, q, req) => {
        const b = await body(req);
        const row = { id: crypto.randomUUID(), ...b };
        milestones.push(row);
        json(res, 200, row);
      },
    ],
    [
      'DELETE',
      /^\/api\/v1\/Milestone\/([^/]+)$/,
      (res, [id]) => {
        const index = milestones.findIndex(m => m.id === id);
        if (index >= 0) milestones.splice(index, 1);
        json(res, 200, {});
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Booking\/stats$/,
      res =>
        json(res, 200, [
          {
            dayOfWeek: 'Monday',
            time: '09:30:00',
            direction: 'WToJ',
            bucket: '24h',
            demandBucket: '0-5',
            deliveryBucket: '24h',
            priority: false,
            total: 60,
            completed: 48,
            refunded: 8,
            cancelled: 4,
            terminated: 0,
            other: 0,
          },
          {
            dayOfWeek: 'Friday',
            time: '18:00:00',
            direction: 'JToW',
            bucket: '2d',
            demandBucket: '5-10',
            deliveryBucket: '6h',
            priority: true,
            total: 40,
            completed: 32,
            refunded: 6,
            cancelled: 2,
            terminated: 0,
            other: 0,
          },
        ]),
    ],
    ['GET', /^\/api\/v1\/Booking\/pnl\/terminal$/, (res, _, q) => json(res, 200, [terminal(q)])],
    [
      'GET',
      /^\/api\/v1\/Booking\/analysis\/pnl$/,
      (res, _, q) =>
        json(res, 200, [
          {
            month: month(q),
            deposits: 1200,
            withdrawalCount: 5,
            withdrawalTotal: 100,
            withdrawalFeeIncome: 4,
            gatewayFees: 36,
            ticketRevenue: 1000,
            ktmbCost: 180,
          },
        ]),
    ],
    ['GET', /^\/api\/v1\/Booking\/analysis$/, (res, _, q) => json(res, 200, analysis(q))],
    [
      'GET',
      /^\/api\/v1\/Booking\/analysis\/profit$/,
      (res, _, q) =>
        json(res, 200, [
          { date: date(q), quarterStartHour: 6, tickets: 60, revenue: 600, cost: 108, withActualCost: 58 },
          { date: date(q), quarterStartHour: 18, tickets: 40, revenue: 400, cost: 72, withActualCost: 40 },
        ]),
    ],
    [
      'GET',
      /^\/api\/v1\/Booking\/analysis\/travel$/,
      (res, _, q) =>
        json(res, 200, [
          { date: q.get('After') ?? date(q), direction: 'WToJ', quarterStartHour: 6, tickets: 60 },
          { date: q.get('After') ?? date(q), direction: 'JToW', quarterStartHour: 18, tickets: 40 },
        ]),
    ],
    [
      'GET',
      /^\/api\/v1\/Booking\/analysis\/boosts$/,
      (res, _, q) => {
        const all = Array.from({ length: 53 }, (_, i) => ({
          bookingId: `booking-${i}`,
          userId: USER_ID,
          userIdentity: 'traveller',
          date: date(q),
          time: '09:30:00',
          direction: i % 2 ? 'WToJ' : 'JToW',
          fee: i % 3 ? 10 : null,
          free: i % 3 === 0,
          boostedAt: '2026-12-13T09:00:00Z',
          grantedBy: i % 5 === 0 ? USER_ID : null,
        }));
        const skip = Number(q.get('Skip') ?? 0);
        json(res, 200, { total: all.length, items: all.slice(skip, skip + 50) });
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Payment\/captured$/,
      res =>
        json(res, 200, [
          {
            paymentIntentId: 'payment-mock-0001',
            capturedAmount: 30,
            currency: 'SGD',
            createdAt: '2026-12-13T09:00:00Z',
            status: 'SUCCEEDED',
          },
        ]),
    ],
    [
      'POST',
      /^\/api\/v1\/Payment\/gateway-fees\/sync$/,
      res => json(res, 200, { synced: 2, missing: [], hasMore: false }),
    ],
    ['GET', /^\/api\/v1\/Booking\/ktmb-fx$/, res => json(res, 200, { current: fx, recent: [fx] })],
    [
      'POST',
      /^\/api\/v1\/Booking\/ktmb-fx$/,
      async (res, _, q, req) => {
        const b = await body(req);
        Object.assign(fx, { rate: b.rate, effectiveAt: b.effectiveAt ?? new Date().toISOString() });
        json(res, 200, fx);
      },
    ],
    ['GET', /^\/api\/v1\.0\/Invoice\/inputs$/, (res, _, q) => json(res, 200, inputs(q.get('Month') ?? '11-2026'))],
    [
      'GET',
      /^\/api\/v1\.0\/Invoice\/settings$/,
      res => json(res, 200, { ...settings, currentPartners: settings.current.partners }),
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Invoice\/settings$/,
      async (res, _, q, req) => {
        const b = await body(req);
        Object.assign(settings.current, b);
        json(res, 200, settings);
      },
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Invoice\/settings\/partners$/,
      async (res, _, q, req) => {
        const b = await body(req);
        settings.current.partners = settings.current.partners.filter(p => p.suffix !== b.suffix);
        if (b.active) settings.current.partners.push(b);
        json(res, 200, settings);
      },
    ],
    ['GET', /^\/api\/v1\.0\/Booking\/ktmb-cost\/history$/, res => json(res, 200, fareHistory)],
    [
      'POST',
      /^\/api\/v1\.0\/Booking\/ktmb-cost$/,
      async (res, _, q, req) => {
        const b = await body(req);
        fareHistory.unshift({
          id: crypto.randomUUID(),
          ...b,
          effectiveAt: b.effectiveAt ?? new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
        json(res, 200, {});
      },
    ],
    ['POST', /^\/api\/v1\.0\/Invoice\/preview$/, async (res, _, q, req) => json(res, 200, computed(await body(req)))],
    [
      'POST',
      /^\/api\/v1\.0\/Invoice\/preview\/document$/,
      (res, _, q) => {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(`<html><body><h1>Mock invoice ${q.get('suffix') ?? ''}</h1></body></html>`);
      },
    ],
    ['GET', /^\/api\/v1\.0\/Invoice$/, res => json(res, 200, stored)],
    [
      'POST',
      /^\/api\/v1\.0\/Invoice\/drafts$/,
      async (res, _, q, req) => {
        const b = await body(req);
        const row = {
          ...b,
          id: crypto.randomUUID(),
          status: 'draft',
          engineVersion: 1,
          netProfit: computed(b.inputs).result.netProfit,
          poolTotal: computed(b.inputs).result.marketingSharePool,
          createdAt: new Date().toISOString(),
          issuedAt: null,
          computed: computed(b.inputs),
        };
        stored.unshift(row);
        json(res, 200, row);
      },
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Invoice\/([^/]+)\/(issue|void)$/,
      async (res, [id, action], q, req) => {
        const row = stored.find(i => i.id === id);
        if (!row) return problem(res, 404, 'Not found', 'Invoice not found');
        row.status = action === 'issue' ? 'issued' : 'void';
        row.issuedAt = new Date().toISOString();
        if (action === 'void') row.voidReason = (await body(req)).reason;
        json(res, 200, row);
      },
    ],
    [
      'GET',
      /^\/api\/v1\.0\/Invoice\/([^/]+)\/document$/,
      (res, [id]) => {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(`<html><body><h1>Mock invoice ${id}</h1></body></html>`);
      },
    ],
    [
      'GET',
      /^\/api\/v1\.0\/Invoice\/([^/]+)$/,
      (res, [id]) => {
        const row = stored.find(i => i.id === id);
        if (row) json(res, 200, row);
        else problem(res, 404, 'Not found', 'Invoice not found');
      },
    ],
  ];
  return routes;
}
