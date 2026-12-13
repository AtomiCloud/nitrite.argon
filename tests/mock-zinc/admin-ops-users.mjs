// Mock zinc plugin for group C /users + /users/[user_id] (auto-mounted by server.mjs).
// Stateful: roles and wipe mutate the in-memory directory. The signed-in mock
// user (mock-user-0001) is served by the base mock; these cover every other id.

const SELF = 'mock-user-0001';

const seed = () =>
  [
    {
      id: 'u-0002-aaaa-bbbb-cccc',
      username: 'alice-tan',
      email: 'alice.tan@example.com',
      emailVerified: true,
      roles: [],
      extraRoles: ['frequent-traveller'],
      usable: 0,
    },
    {
      id: 'u-0003-aaaa-bbbb-cccc',
      username: 'bob-lim',
      email: 'bob.lim@example.com',
      emailVerified: false,
      roles: [],
      extraRoles: [],
      usable: 12.5,
    },
    {
      id: 'u-0004-aaaa-bbbb-cccc',
      username: 'staff-siti',
      email: 'siti@example.com',
      emailVerified: true,
      roles: ['admin'],
      extraRoles: ['partner', 'vip'],
      usable: 0,
    },
    {
      id: 'u-0005-aaaa-bbbb-cccc',
      username: 'owner-wei',
      email: 'wei@example.com',
      emailVerified: true,
      roles: ['admin', 'owner'],
      extraRoles: [],
      usable: 0,
    },
    {
      id: 'u-0006-aaaa-bbbb-cccc',
      username: 'deleted-a1b2c3d4',
      email: null,
      emailVerified: false,
      roles: [],
      extraRoles: [],
      usable: 0,
    },
    {
      id: 'u-0007-aaaa-bbbb-cccc',
      username: 'chen-jia-hui',
      email: 'jiahui@example.com',
      emailVerified: true,
      roles: [],
      extraRoles: [],
      usable: 0,
    },
  ].map(u => ({ ...u, extraRoles: [...u.extraRoles], withdrawing: u.username === 'chen-jia-hui' }));
let users = seed();

const principal = u => ({
  id: u.id,
  username: u.username,
  email: u.email,
  emailVerified: u.emailVerified,
  roles: u.roles,
  extraRoles: u.extraRoles,
  emailNotifications: true,
});
const walletOf = u => ({
  id: `w-${u.id}`,
  userId: u.id,
  usable: u.usable,
  withdrawReserve: u.withdrawing ? 20 : 0,
  bookingReserve: 0,
});

const payments = Array.from({ length: 27 }, (_, i) => ({
  id: `5a1f0c1e-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
  externalReference: i % 5 === 4 ? null : `int_hkdm${String(1000 + i)}abcdefgh`,
  gateway: 'Airwallex',
  createdAt: new Date(Date.UTC(2026, 10, 28 - i, 3, 15)).toISOString(),
  amount: 10 + i,
  capturedAmount: i % 4 === 3 ? 0 : 10 + i,
  currency: 'SGD',
  status: i % 4 === 3 ? 'CANCELLED' : i % 7 === 6 ? 'REQUIRES_PAYMENT_METHOD' : 'SUCCEEDED',
  lastUpdated: new Date(Date.UTC(2026, 10, 28 - i, 3, 20)).toISOString(),
}));

export function makeRoutes({ json, problem }) {
  const find = id => users.find(u => u.id === id);
  const detail = u => ({ principal: principal(u), wallet: walletOf(u) });
  const has = (v, q) => (v ?? '').toLowerCase().includes(q.toLowerCase());
  return [
    // test hook: restore the seeded directory between e2e tests
    [
      'POST',
      /^\/__mock\/admin-ops-users\/reset$/,
      res => {
        users = seed();
        json(res, 200, { ok: true });
      },
    ],
    [
      'GET',
      /^\/api\/v1\/User$/,
      (res, _p, sp) => {
        const limit = Number(sp.get('Limit') ?? 100);
        const out = users
          .filter(u => (sp.get('Username') ? has(u.username, sp.get('Username')) : true))
          .filter(u => (sp.get('Id') ? has(u.id, sp.get('Id')) : true))
          .filter(u => (sp.get('Email') ? has(u.email, sp.get('Email')) : true))
          .slice(0, limit)
          .map(principal);
        json(res, 200, out);
      },
    ],
    [
      'GET',
      /^\/api\/v1\/User\/(?!mock-user-0001$)([^/]+)$/,
      (res, [id]) => {
        const u = find(id);
        return u ? json(res, 200, detail(u)) : problem(res, 404, 'Not Found', 'user not found');
      },
    ],
    [
      'POST',
      /^\/api\/v1\/User\/([^/]+)\/roles\/([^/]+)$/,
      (res, [id, role]) => {
        const u = find(id);
        if (!u) return problem(res, 404, 'Not Found', 'user not found');
        if (!u.extraRoles.includes(role)) u.extraRoles.push(role);
        json(res, 200, principal(u));
      },
    ],
    [
      'DELETE',
      /^\/api\/v1\/User\/([^/]+)\/roles\/([^/]+)$/,
      (res, [id, role]) => {
        const u = find(id);
        if (!u) return problem(res, 404, 'Not Found', 'user not found');
        u.extraRoles = u.extraRoles.filter(r => r !== role);
        json(res, 200, principal(u));
      },
    ],
    [
      'POST',
      /^\/api\/v1\/User\/([^/]+)\/wipe$/,
      (res, [id]) => {
        const u = find(id);
        if (!u) return problem(res, 404, 'Not Found', 'user not found');
        const conflict = reason =>
          json(res, 409, {
            type: 'https://mock.zinc/409',
            title: 'Conflict',
            status: 409,
            detail: reason,
            traceId: 'mock-trace',
            data: { userId: id, reason },
          });
        if (u.username.startsWith('deleted-')) return conflict('already_wiped');
        if (u.usable > 0) return conflict('wallet_not_empty');
        if (u.withdrawing) return conflict('withdrawal_in_flight');
        u.username = `deleted-${id.slice(2, 6)}0000`;
        u.email = null;
        u.emailVerified = false;
        u.extraRoles = [];
        json(res, 200, { id, wipedAt: new Date().toISOString() });
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Payment$/,
      (res, _p, sp) => {
        const limit = Number(sp.get('Limit') ?? 20);
        const skip = Number(sp.get('Skip') ?? 0);
        // only the first user has payments; everyone else's wallet is empty
        const walletId = sp.get('WalletId') ?? '';
        json(
          res,
          200,
          walletId === `w-${users[0].id}` || walletId === 'w-0001' ? payments.slice(skip, skip + limit) : [],
        );
      },
    ],
  ];
}

export { SELF };
