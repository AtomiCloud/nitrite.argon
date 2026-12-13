/**
 * Page group E (account) mock zinc routes, auto-mounted by server.mjs before
 * the base routes: username availability, user create, booking-email opt-out.
 * Test hooks: GET /__mock/account returns what the pages did.
 */
const TAKEN = new Set(['traveller', 'admin', 'owner', 'snatcherseal', 'taken-name']);

export function makeRoutes({ json, problem, body, USER_ID }) {
  const state = { created: [], emailNotifications: true, emailNotificationCalls: 0 };

  return [
    ['GET', /^\/__mock\/account$/, res => json(res, 200, state)],
    [
      'GET',
      /^\/api\/v1\/User\/exist\/([^/]+)$/,
      (res, [name]) => json(res, 200, { exists: TAKEN.has(name) || state.created.includes(name) }),
    ],
    [
      'POST',
      /^\/api\/v1\/User$/,
      async (res, _p, _q, req) => {
        const b = await body(req);
        const username = b?.username;
        if (typeof username !== 'string' || !/^[a-z](-?[a-z0-9]+)*$/.test(username)) {
          return problem(res, 400, 'Bad Request', 'invalid username');
        }
        if (TAKEN.has(username) || state.created.includes(username)) {
          return problem(res, 409, 'Conflict', 'username already exists');
        }
        state.created.push(username);
        return json(res, 200, { id: 'mock-new-user', username });
      },
    ],
    [
      'PUT',
      /^\/api\/v1\/User\/([^/]+)\/email-notifications$/,
      async (res, [id], _q, req) => {
        const b = await body(req);
        state.emailNotificationCalls += 1;
        state.emailNotifications = b?.enabled !== false;
        return json(res, 200, {
          id,
          username: 'traveller',
          email: 'traveller@example.com',
          emailVerified: true,
          emailNotifications: state.emailNotifications,
        });
      },
    ],
    // reflect the saved opt-out on the next profile load
    [
      'GET',
      /^\/api\/v1\/User\/([^/]+)$/,
      (res, [id]) =>
        id === USER_ID
          ? json(res, 200, {
              principal: {
                id,
                username: 'traveller',
                email: 'traveller@example.com',
                emailVerified: true,
                roles: (process.env.AUTH_MOCK_ROLES ?? '').split(',').filter(Boolean),
                emailNotifications: state.emailNotifications,
              },
              wallet: {
                id: 'w-0001',
                userId: id,
                usable: Number(process.env.MOCK_BALANCE ?? 48.5),
                withdrawReserve: 0,
                bookingReserve: 0,
              },
            })
          : problem(res, 404, 'Not Found', 'user not found'),
    ],
  ];
}
