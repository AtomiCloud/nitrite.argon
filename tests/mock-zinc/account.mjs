/**
 * Page group E (account) mock zinc routes, auto-mounted by server.mjs before
 * the base routes: username availability, user create, booking-email opt-out, marketing consent.
 * Test hooks: GET /__mock/account returns what the pages did; POST /__mock/account/reset forgets the profiles made
 * for "mock-auto-*" users (auto-onboarding), whose id rides on the bearer (`mock-access-token:<id>`).
 */
const TAKEN = new Set(['traveller', 'admin', 'owner', 'nitrite', 'taken-name']);

export function makeRoutes({ json, problem, body, USER_ID }) {
  const state = {
    created: [],
    emailNotifications: true,
    emailNotificationCalls: 0,
    // zinc marketing consent (contract: PUT User/{id}/marketing-consent {enabled}; POST User body marketingConsent):
    // kept PER USER ID as { marketingConsent, marketingConsentAt }: default false / null (never decided), set from the
    // register body (stamped only when ticked), `marketingConsentAt` moves only when a PUT changes the value
    consents: {},
    marketingConsentCalls: 0,
    // ids zinc would answer 404 for (the PDPA wipe)
    wiped: [],
    // artificial latency (ms) for the next requests, so a test can look at the pending state
    delay: { create: 0, marketing: 0 },
    // the marketingConsent value each registration sent, by username (absent in the body = false)
    createdConsent: {},
    // the raw POST User bodies, so a test can see exactly what argon sent
    createBodies: [],
    auto: {},
    failCreate: 0,
    failMarketing: 0,
  };
  const wait = ms => (ms > 0 ? new Promise(r => setTimeout(r, ms)) : null);
  const consentOf = id => (state.consents[id] ??= { marketingConsent: false, marketingConsentAt: null });
  // the users GET/PUT answer for: the signed-in mock user and the mock-auto-* users a test created, never a wiped one
  const known = id => (id === USER_ID || Boolean(state.auto[id])) && !state.wiped.includes(id);
  const principal = id => ({
    id,
    username: state.auto[id] ?? 'traveller',
    email: 'traveller@example.com',
    emailVerified: true,
    roles: (process.env.AUTH_MOCK_ROLES ?? '').split(',').filter(Boolean),
    emailNotifications: state.emailNotifications,
    ...consentOf(id),
  });
  const bearerId = req => String(req.headers.authorization ?? '').replace(/^Bearer mock-access-token:?/, '') || null;

  return [
    ['GET', /^\/__mock\/account$/, res => json(res, 200, state)],
    [
      // make the next user creations fail with this status (0 = stop failing)
      'POST',
      /^\/__mock\/account\/fail-create$/,
      async (res, _p, _q, req) => {
        state.failCreate = Number((await body(req))?.status ?? 0);
        json(res, 200, { ok: true });
      },
    ],
    [
      'POST',
      /^\/__mock\/account\/reset$/,
      res => {
        for (const name of Object.values(state.auto)) state.created = state.created.filter(n => n !== name);
        state.auto = {};
        state.failCreate = 0;
        state.failMarketing = 0;
        state.emailNotifications = true;
        state.emailNotificationCalls = 0;
        state.consents = {};
        state.wiped = [];
        state.delay = { create: 0, marketing: 0 };
        state.marketingConsentCalls = 0;
        state.createdConsent = {};
        state.createBodies = [];
        json(res, 200, { ok: true });
      },
    ],
    [
      // hold the next creations / marketing-consent saves for this many ms ({ create?, marketing? })
      'POST',
      /^\/__mock\/account\/delay$/,
      async (res, _p, _q, req) => {
        const b = (await body(req)) ?? {};
        state.delay = { create: Number(b.create ?? 0), marketing: Number(b.marketing ?? 0) };
        json(res, 200, { ok: true });
      },
    ],
    [
      // the PDPA wipe: this user is gone for GET / PUT marketing-consent
      'POST',
      /^\/__mock\/account\/wipe$/,
      async (res, _p, _q, req) => {
        const id = (await body(req))?.id;
        if (typeof id === 'string') state.wiped.push(id);
        json(res, 200, { ok: true });
      },
    ],
    [
      // make the next marketing-consent saves fail with this status (0 = stop failing)
      'POST',
      /^\/__mock\/account\/fail-marketing$/,
      async (res, _p, _q, req) => {
        state.failMarketing = Number((await body(req))?.status ?? 0);
        json(res, 200, { ok: true });
      },
    ],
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
        const who = bearerId(req);
        await wait(state.delay.create);
        if (state.failCreate) return problem(res, state.failCreate, 'Mock failure', 'user creation refused');
        if (typeof username !== 'string' || !/^[a-z](-?[a-z0-9]+)*$/.test(username)) {
          return problem(res, 400, 'Bad Request', 'invalid username');
        }
        if (TAKEN.has(username) || state.created.includes(username)) {
          return problem(res, 409, 'Conflict', 'username already exists');
        }
        state.created.push(username);
        state.createBodies.push(b);
        state.createdConsent[username] = b?.marketingConsent === true;
        // a user the auto-onboarding tests made now exists for GET User/{id}, like in zinc
        if (who?.startsWith('mock-auto-')) {
          if (state.auto[who]) return problem(res, 409, 'Conflict', 'user already exists');
          state.auto[who] = username;
        }
        // zinc: absent / null = false; the stamp is the decision time, only when ticked
        const id = who ?? 'mock-new-user';
        state.consents[id] = {
          marketingConsent: b?.marketingConsent === true,
          marketingConsentAt: b?.marketingConsent === true ? new Date().toISOString() : null,
        };
        return json(res, 200, {
          id,
          username,
          emailNotifications: true,
          ...state.consents[id],
        });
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
          ...consentOf(id),
        });
      },
    ],
    [
      'PUT',
      /^\/api\/v1\/User\/([^/]+)\/marketing-consent$/,
      async (res, [id], _q, req) => {
        const b = await body(req);
        state.marketingConsentCalls += 1;
        await wait(state.delay.marketing);
        if (state.failMarketing) return problem(res, state.failMarketing, 'Mock failure', 'marketing consent refused');
        if (!known(id)) return problem(res, 404, 'Not Found', 'user not found');
        if (typeof b?.enabled !== 'boolean') return problem(res, 400, 'Bad Request', 'enabled must be true or false');
        // idempotent: the timestamp moves only when the value does
        const c = consentOf(id);
        if (c.marketingConsent !== b.enabled) {
          c.marketingConsent = b.enabled;
          c.marketingConsentAt = new Date().toISOString();
        }
        return json(res, 200, principal(id));
      },
    ],
    // reflect the saved opt-out on the next profile load
    [
      'GET',
      /^\/api\/v1\/User\/([^/]+)$/,
      (res, [id]) =>
        // "mock-anon*": the session is no longer accepted (zinc 401), so argon treats the viewer as signed out and
        // shows Sign in (tests/e2e/brand-loader.spec.ts)
        id.startsWith('mock-anon')
          ? problem(res, 401, 'Unauthorized', 'session not accepted')
          : known(id)
            ? json(res, 200, {
                principal: principal(id),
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
