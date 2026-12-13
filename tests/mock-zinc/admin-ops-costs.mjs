// Stateful mock for /costs (admin ops, costs area): base cost history, cost
// policies CRUD, priority settings. In-memory; resets when the mock restarts.
const now = Date.now();
const iso = ms => new Date(ms).toISOString();

export function makeRoutes({ json, problem, body }) {
  /** newest first, like zinc */
  const costs = [
    { id: '9c000000-0000-4000-8000-000000000003', createdAt: iso(now - 2 * 864e5), cost: 18 },
    { id: '9c000000-0000-4000-8000-000000000002', createdAt: iso(now - 40 * 864e5), cost: 16 },
    { id: '9c000000-0000-4000-8000-000000000001', createdAt: iso(now - 120 * 864e5), cost: 15 },
  ];
  const policies = [
    {
      id: 'a0000000-0000-4000-8000-000000000001',
      createdAt: iso(now - 30 * 864e5),
      name: 'Peak weekend surcharge',
      enabled: true,
      matchDate: null,
      matchTime: null,
      matchDayOfWeek: 'Friday',
      matchDirection: 'WToJ',
      leadTimeUnderHours: null,
      amount: 2,
      isPercentage: false,
      effectiveAt: null,
      expiresAt: null,
    },
    {
      id: 'a0000000-0000-4000-8000-000000000002',
      createdAt: iso(now - 20 * 864e5),
      name: 'Late purchase',
      enabled: true,
      matchDate: null,
      matchTime: null,
      matchDayOfWeek: null,
      matchDirection: null,
      leadTimeUnderHours: 12,
      amount: 10,
      isPercentage: true,
      effectiveAt: null,
      expiresAt: null,
    },
    {
      id: 'a0000000-0000-4000-8000-000000000003',
      createdAt: iso(now - 10 * 864e5),
      name: 'Festive promo',
      enabled: false,
      matchDate: '25-12-2026',
      matchTime: '09:30:00',
      matchDayOfWeek: null,
      matchDirection: null,
      leadTimeUnderHours: null,
      amount: -1.5,
      isPercentage: false,
      effectiveAt: iso(now),
      expiresAt: iso(now + 30 * 864e5),
    },
  ];
  let priority = [
    {
      name: 'Staff always allowed',
      allow: true,
      target: { matchMode: 'Any', matches: [{ matchType: 'Role', value: 'admin' }] },
      windowStartSgt: null,
      windowEndSgt: null,
      minHoursToDeparture: null,
      maxHoursToDeparture: null,
      feeKind: 'Flat',
      feeValue: 0,
      slotCap: null,
    },
    {
      name: 'Block last 6 hours',
      allow: false,
      target: null,
      windowStartSgt: null,
      windowEndSgt: null,
      minHoursToDeparture: null,
      maxHoursToDeparture: 6,
      feeKind: 'Flat',
      feeValue: 0,
      slotCap: null,
    },
    {
      name: 'Everyone else',
      allow: true,
      target: null,
      windowStartSgt: '08:00:00',
      windowEndSgt: '22:00:00',
      minHoursToDeparture: 6,
      maxHoursToDeparture: null,
      feeKind: 'Percent',
      feeValue: 15,
      slotCap: 5,
    },
  ];
  let seq = 4;
  const toPolicy = (id, createdAt, b) => ({
    id,
    createdAt,
    name: b.name ?? null,
    enabled: !!b.enabled,
    matchDate: b.matchDate ?? null,
    matchTime: b.matchTime ?? null,
    matchDayOfWeek: b.matchDayOfWeek ?? null,
    matchDirection: b.matchDirection ?? null,
    leadTimeUnderHours: b.leadTimeUnderHours ?? null,
    amount: b.amount,
    isPercentage: !!b.isPercentage,
    effectiveAt: b.effectiveAt ?? null,
    expiresAt: b.expiresAt ?? null,
  });

  return [
    ['GET', /^\/api\/v1\/Cost$/, res => json(res, 200, costs)],
    [
      'POST',
      /^\/api\/v1\/Cost$/,
      async (res, _p, _s, req) => {
        const b = await body(req);
        if (!b || !(b.cost > 0)) return problem(res, 400, 'Bad Request', 'cost must be positive');
        const row = {
          id: `9c000000-0000-4000-8000-${String(100 + costs.length).padStart(12, '0')}`,
          createdAt: iso(Date.now()),
          cost: b.cost,
        };
        costs.unshift(row);
        json(res, 200, row);
      },
    ],
    ['GET', /^\/api\/v1\/Cost\/policies$/, res => json(res, 200, policies)],
    [
      'POST',
      /^\/api\/v1\/Cost\/policies$/,
      async (res, _p, _s, req) => {
        const b = await body(req);
        if (!b?.name?.trim()) return problem(res, 400, 'Bad Request', 'name is required');
        const row = toPolicy(`a0000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`, iso(Date.now()), b);
        policies.push(row);
        json(res, 200, row);
      },
    ],
    [
      'PUT',
      /^\/api\/v1\/Cost\/policies\/([^/]+)$/,
      async (res, [id], _s, req) => {
        const i = policies.findIndex(p => p.id === id);
        if (i < 0) return problem(res, 404, 'Not Found', 'policy not found');
        const b = await body(req);
        policies[i] = toPolicy(id, policies[i].createdAt, b);
        json(res, 200, policies[i]);
      },
    ],
    [
      'DELETE',
      /^\/api\/v1\/Cost\/policies\/([^/]+)$/,
      (res, [id]) => {
        const i = policies.findIndex(p => p.id === id);
        if (i < 0) return problem(res, 404, 'Not Found', 'policy not found');
        policies.splice(i, 1);
        res.writeHead(204);
        res.end();
      },
    ],
    ['GET', /^\/api\/v1\/Booking\/priority\/settings$/, res => json(res, 200, { policies: priority })],
    [
      'POST',
      /^\/api\/v1\/Booking\/priority\/settings$/,
      async (res, _p, _s, req) => {
        const b = await body(req);
        if (!Array.isArray(b?.policies)) return problem(res, 400, 'Bad Request', 'policies required');
        priority = b.policies;
        json(res, 200, { policies: priority });
      },
    ],
  ];
}
