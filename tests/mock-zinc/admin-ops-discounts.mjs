// Stateful mock for the /discounts admin page. Mounted by server.mjs.
// Create/update/delete mutate this in-memory list; list honours the filters.
export function makeRoutes({ json, problem, body }) {
  const iso = d => new Date(Date.now() + d * 86400_000).toISOString();
  let seq = 3;
  const discounts = [
    {
      id: '00000000-0000-4000-8000-0000000000d1',
      record: {
        name: 'Early bird',
        description: '10% off the 9:30 train',
        amount: 0.1,
        type: 'Percentage',
        matchDate: null,
        matchTime: '09:30:00',
        matchDayOfWeek: null,
        matchDirection: null,
        leadTimeAtLeastHours: 24,
        effectiveAt: null,
        expiresAt: null,
      },
      status: { disabled: false },
      target: { matchMode: 'None', matches: [] },
    },
    {
      id: '00000000-0000-4000-8000-0000000000d2',
      record: {
        name: 'Staff weekend',
        description: 'S$3 off for staff on weekends',
        amount: 3,
        type: 'Flat',
        matchDate: null,
        matchTime: null,
        matchDayOfWeek: 'Saturday',
        matchDirection: 'JToW',
        leadTimeAtLeastHours: null,
        effectiveAt: iso(-7),
        expiresAt: iso(60),
      },
      status: { disabled: true },
      target: {
        matchMode: 'Any',
        matches: [
          { matchType: 'Role', value: 'staff' },
          { matchType: 'UserId', value: 'mock-user-0001' },
        ],
      },
    },
  ];
  const find = id => discounts.find(d => d.id === id);
  const ID = '([0-9a-fA-F-]{36})';
  return [
    [
      'GET',
      /^\/api\/v1(?:\.0)?\/Discount$/,
      (res, _p, sp) => {
        const search = (sp.get('Search') ?? '').toLowerCase();
        const type = sp.get('DiscountType') ?? '';
        const mode = sp.get('MatchMode') ?? '';
        const dis = sp.get('Disabled');
        const out = discounts.filter(
          d =>
            (!search || `${d.record.name} ${d.record.description}`.toLowerCase().includes(search)) &&
            (!type || d.record.type === type) &&
            (!mode || d.target.matchMode === mode) &&
            (dis == null || dis === '' || d.status.disabled === (dis === 'true')),
        );
        json(res, 200, out);
      },
    ],
    [
      'POST',
      /^\/api\/v1(?:\.0)?\/Discount$/,
      async (res, _p, _sp, req) => {
        const b = await body(req);
        if (!b?.record?.name) return problem(res, 400, 'Bad Request', 'name is required');
        const d = {
          id: `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
          record: b.record,
          status: { disabled: false },
          target: b.target ?? { matchMode: 'None', matches: [] },
        };
        discounts.push(d);
        json(res, 200, d);
      },
    ],
    [
      'GET',
      new RegExp(`^/api/v1(?:\\.0)?/Discount/${ID}$`),
      (res, [id]) => {
        const d = find(id);
        return d ? json(res, 200, d) : problem(res, 404, 'Not Found', 'discount not found');
      },
    ],
    [
      'PUT',
      new RegExp(`^/api/v1(?:\\.0)?/Discount/${ID}$`),
      async (res, [id], _sp, req) => {
        const d = find(id);
        if (!d) return problem(res, 404, 'Not Found', 'discount not found');
        const b = await body(req);
        d.record = b.record;
        d.target = b.target;
        d.status = b.status;
        json(res, 200, d);
      },
    ],
    [
      'DELETE',
      new RegExp(`^/api/v1(?:\\.0)?/Discount/${ID}$`),
      (res, [id]) => {
        const i = discounts.findIndex(d => d.id === id);
        if (i < 0) return problem(res, 404, 'Not Found', 'discount not found');
        discounts.splice(i, 1);
        res.writeHead(204);
        res.end();
      },
    ],
  ];
}
