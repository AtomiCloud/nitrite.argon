#!/usr/bin/env node
/**
 * Mock zinc for local UI work, e2e tests and screenshots. Serves just the
 * endpoints the pages call, with deterministic fixtures. NOT a contract test:
 * real zinc stays the source of truth. Start with `pnpm mock:zinc`
 * (PORT, default 9002) and run Next with AUTH_MOCK=1 ZINC_API_URL=http://localhost:9002.
 *
 * Fixture rules:
 *  - dates up to 30 days ahead (SGT) are "released" (confirmed rows), later
 *    dates are unreleased (pre-order) and the detail endpoint synthesizes
 *    {confirmed:false} like zinc does;
 *  - 09:30 departures get an "Early bird" 10% discount, 18:00+ a peak-hour +S$2;
 *  - purchases succeed unless expectedCost differs from the current quote;
 *  - a purchase with paymentMethod "card" needs the card routes' Active card (cards.mjs) and never touches the wallet.
 */
import { createServer } from 'node:http';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { users } from './_shared.mjs';

const PORT = Number(process.env.PORT ?? 9002);
const USER_ID = 'mock-user-0001';
let balance = Number(process.env.MOCK_BALANCE ?? 48.5);
// the viewer's wallet: account.mjs serves GET User/:id from MOCK_BALANCE, so every debit updates both
const setBalance = v => {
  balance = Math.round(v * 100) / 100;
  process.env.MOCK_BALANCE = String(balance);
};
const bookings = [];
// plugins fill these in (cards.mjs: whether the user may book by card, and a record of card purchases)
const hooks = { card: () => ({ ok: true }), purchased: () => {}, boostFee: () => 3, boostGuard: () => null };
const passengers = [
  {
    id: '6a1f0c1e-0000-4000-8000-000000000001',
    userId: USER_ID,
    fullName: 'TAN AH KOW',
    gender: 'M',
    passportNumber: 'K1234567A',
    passportExpiry: '14-08-2031',
  },
  {
    id: '6a1f0c1e-0000-4000-8000-000000000002',
    userId: USER_ID,
    fullName: 'LIM MEI LING',
    gender: 'F',
    passportNumber: 'E7654321B',
    passportExpiry: '02-01-2030',
  },
];

const TIMINGS = {
  WToJ: [
    '08:30:00',
    '09:30:00',
    '10:45:00',
    '12:00:00',
    '14:00:00',
    '16:15:00',
    '18:00:00',
    '19:15:00',
    '20:30:00',
    '22:00:00',
    '23:00:00',
  ],
  JToW: [
    '05:00:00',
    '05:30:00',
    '06:00:00',
    '06:30:00',
    '07:00:00',
    '07:30:00',
    '08:45:00',
    '10:00:00',
    '11:30:00',
    '13:00:00',
    '15:15:00',
    '17:30:00',
    '19:00:00',
    '21:15:00',
    '22:30:00',
  ],
};

function sgtToday() {
  const s = new Date(Date.now() + 8 * 3600_000);
  return new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
}
function parseZinc(d) {
  const [dd, mm, yy] = d.split('-').map(Number);
  return new Date(Date.UTC(yy, mm - 1, dd));
}
function daysAhead(date) {
  return Math.round((parseZinc(date) - sgtToday()) / 86_400_000);
}
const released = date => daysAhead(date) <= 30;

// set by POST /__mock/schedule/empty { date } (the perf gate's empty-day case, specs, screenshots): that day sells
// no ticket in either direction, as a real day does after its last bookable train
const soldOut = new Set();

function count(date, direction, time) {
  // deterministic spread of queue sizes: 0..14
  const seed = [...`${date}${direction}${time}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const total = seed % 15;
  const priority = Math.min(total, seed % 3);
  return { date, direction, time, ticketsNeeded: total, priority, normal: total - priority };
}

function price(date, direction, time) {
  const base = 12;
  const policyLines = [];
  if (time >= '18:00:00') policyLines.push({ name: 'Peak hour', delta: 2 });
  if (daysAhead(date) <= 1) policyLines.push({ name: 'Last-minute', delta: 1.5 });
  const subtotal = base + policyLines.reduce((a, l) => a + l.delta, 0);
  const discounts = [];
  let final = subtotal;
  if (time === '09:30:00') {
    discounts.push({ name: 'Early bird', description: '10% off the 9:30 train', amount: 0.1, type: 'Percentage' });
    final = Math.round(subtotal * 0.9 * 100) / 100;
  }
  return { time, baseCost: base, policyLines, subtotal, discounts, final, quote: final.toFixed(2) };
}

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}
const problem = (res, status, title, detail) =>
  json(res, status, { type: `https://mock.zinc/${status}`, title, status, detail, traceId: 'mock-trace' });

// a known zinc Problem (the type URI argon classifies by), e.g. booking_price_changed. argon only reads a typed
// payload (`data`) or classifies the status of a Problem whose identity it declares (src/lib/api/problem-ids.ts):
// `problem()` above stays the unknown path, so a route a screen reacts to must answer with this one.
const zincProblem = (res, status, id, title, detail, data) =>
  json(res, status, {
    type: `https://mock.zinc/docs/mock/nitrite/zinc/api/v1/${id}`,
    title,
    status,
    detail,
    traceId: 'mock-trace',
    ...(data === undefined ? {} : { data }),
  });

// what the boost costs now; a test changes it to move the price under an open confirmation (0 = a free boost)
let boostFeeValue = 3;
const boostFee = () => boostFeeValue;
hooks.boostFee = boostFee;
// what the purchase endpoints did: replayed keys and boost fee guards that fired
const replays = [];
const priceGuards = [];
// the boost fee guard, shared with the trips mock: null when the approved fee still holds, else the 409 problem
hooks.boostGuard = expected => {
  const actual = String(boostFee());
  if (expected === null || expected === actual) return null;
  priceGuards.push({ expected, actual });
  return { expected, actual };
};

// zinc's purchase Idempotency-Key: per user, the same key + body replays the stored booking, another body is 409
const idempotent = new Map();

async function body(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null;
}

const routes = [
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
              emailNotifications: true,
            },
            wallet: { id: 'w-0001', userId: id, usable: balance, withdrawReserve: 0, bookingReserve: 0 },
          })
        : problem(res, 404, 'Not Found', 'user not found'),
  ],
  ['PUT', /^\/api\/v1\/User\/([^/]+)$/, (res, [id]) => json(res, 200, { id })],
  [
    'GET',
    /^\/api\/v1\/Schedule\/range\/([^/]+)\/([^/]+)$/,
    (res, [from]) =>
      json(res, 200, released(from) ? [{ date: from, confirmed: true, jToWExcluded: [], wToJExcluded: [] }] : []),
  ],
  [
    'GET',
    /^\/api\/v1\/Schedule\/([^/]+)$/,
    (res, [date]) =>
      json(
        res,
        200,
        released(date)
          ? {
              date,
              confirmed: true,
              jToWExcluded: soldOut.has(date) ? TIMINGS.JToW : ['22:30:00'],
              wToJExcluded: soldOut.has(date) ? TIMINGS.WToJ : ['23:00:00'],
            }
          : { date, confirmed: false, jToWExcluded: [], wToJExcluded: [] },
      ),
  ],
  [
    'GET',
    /^\/api\/v1\/Timing\/(WToJ|JToW)$/,
    (res, [d]) => json(res, 200, { principal: { direction: d, timings: TIMINGS[d] } }),
  ],
  [
    'GET',
    /^\/api\/v1\/Booking\/counts\/(WToJ|JToW)\/([^/]+)$/,
    (res, [d, date]) =>
      json(
        res,
        200,
        TIMINGS[d].map(t => count(date, d, t)),
      ),
  ],
  [
    'GET',
    /^\/api\/v1\/Cost\/summary\/batch$/,
    (res, _m, q) =>
      json(
        res,
        200,
        (q.get('Times') ?? '')
          .split(',')
          .filter(Boolean)
          .map(t => price(q.get('Date'), q.get('Direction'), t)),
      ),
  ],
  [
    'GET',
    /^\/api\/v1\/Cost\/summary$/,
    (res, _m, q) => {
      const { time, ...rest } = price(q.get('Date'), q.get('Direction'), q.get('Time'));
      void time;
      json(res, 200, rest);
    },
  ],
  [
    'GET',
    /^\/api\/v1\/Booking\/priority\/eligibility$/,
    res => json(res, 200, { eligible: true, fee: boostFee(), free: boostFee() === 0, slotCap: 4, slotsLeft: 3 }),
  ],
  [
    // test hooks: what the idempotent purchase and the boost guard did, and moving the boost price
    'GET',
    /^\/__mock\/purchase$/,
    res => json(res, 200, { replays, priceGuards, boostFee: boostFee() }),
  ],
  [
    'POST',
    /^\/__mock\/purchase\/reset$/,
    async (res, _m, _q, req) => {
      const b = (await body(req)) ?? {};
      boostFeeValue = typeof b.boostFee === 'number' ? b.boostFee : 3;
      // a test can set the viewer's wallet (a short wallet); left alone when not sent
      if (typeof b.balance === 'number') {
        balance = b.balance;
        // account.mjs serves the viewer (GET User/:id) and reads this on every request
        process.env.MOCK_BALANCE = String(b.balance);
      }
      replays.length = 0;
      priceGuards.length = 0;
      json(res, 200, { ok: true });
    },
  ],
  ['GET', /^\/api\/v1\/Passenger$/, res => json(res, 200, passengers)],
  [
    'POST',
    /^\/api\/v1\/Passenger\/([^/]+)$/,
    async (res, [userId], _q, req) => {
      const b = await body(req);
      const p = { id: crypto.randomUUID(), userId, ...b };
      passengers.push(p);
      json(res, 200, p);
    },
  ],
  [
    'POST',
    /^\/api\/v1\/Booking\/([^/]+)\/purchase$/,
    async (res, [userId], _q, req) => {
      const b = await body(req);
      const key = req.headers['idempotency-key'];
      if (key !== undefined && (key.length < 1 || key.length > 128))
        return zincProblem(
          res,
          400,
          'booking_submission_problem',
          'Bad key',
          'Supply an Idempotency-Key of 1 to 128 characters',
        );
      const stored = key === undefined ? undefined : idempotent.get(`${userId}:${key}`);
      if (stored) {
        if (stored.hash !== JSON.stringify(b))
          return zincProblem(
            res,
            409,
            'booking_submission_problem',
            'Conflict',
            'Idempotency-Key was used for a different request',
          );
        // a replay reads the booking back as it is now, and creates nothing
        replays.push(stored.id);
        return json(
          res,
          200,
          bookings.find(x => x.id === stored.id),
        );
      }
      const current = price(b.date, b.direction, b.time);
      if (b.expectedCost !== current.quote)
        return problem(res, 409, 'Price Changed', 'The price changed, please review again');
      const byCard = b.paymentMethod === 'card';
      if (byCard) {
        const e = hooks.card();
        if (!e.ok) return problem(res, e.status, e.title, e.detail);
      } else if (userId !== USER_ID) {
        // an admin's assisted purchase: zinc books it against the CUSTOMER's wallet, never the viewer's
        const customer = users.find(u => u.id === userId);
        if (!customer) return problem(res, 404, 'Not Found', 'user not found');
        if (customer.usable < current.final) return problem(res, 400, 'Insufficient Balance', 'Insufficient balance');
        customer.usable = Math.round((customer.usable - current.final) * 100) / 100;
      } else {
        if (balance < current.final) return problem(res, 400, 'Insufficient Balance', 'Insufficient balance');
        setBalance(balance - current.final);
      }
      const booking = {
        id: crypto.randomUUID(),
        userId,
        status: 'Pending',
        paymentMethod: byCard ? 'card' : 'wallet',
        ...b,
      };
      bookings.push(booking);
      if (key !== undefined) idempotent.set(`${userId}:${key}`, { hash: JSON.stringify(b), id: booking.id });
      hooks.purchased(booking);
      json(res, 200, booking);
    },
  ],
  [
    'POST',
    /^\/api\/v1\/Booking\/([^/]+)\/prioritize$/,
    (res, [id], q) => {
      // zinc's boost fee guard: the fee the customer approved ("3", a canonical decimal) must be the fee now
      const expected = q.get('expectedPriorityFee');
      const actual = String(boostFee());
      if (hooks.boostGuard(expected)) {
        return zincProblem(
          res,
          409,
          'booking_price_changed',
          'Price changed',
          `expected ${expected}, actual ${actual}`,
        );
      }
      // zinc's money rule: a card boost is charged to the card later and a free boost moves nothing; only a PAID
      // boost of a WALLET booking is collected now, from the booking OWNER's wallet. Bookings this mock did not make
      // (the trips fixtures) move no money here.
      const fee = boostFee();
      const booked = bookings.find(x => x.id === id);
      if (booked && booked.paymentMethod === 'wallet' && fee > 0) {
        if (booked.userId === USER_ID) setBalance(balance - fee);
        else {
          const owner = users.find(u => u.id === booked.userId);
          if (owner) owner.usable = Math.round((owner.usable - fee) * 100) / 100;
        }
      }
      json(res, 200, { id, priority: true });
    },
  ],
  [
    // a booking made through the purchase flow, read back by id (the success page verifies it, like zinc would)
    'GET',
    /^\/api\/v1(?:\.0)?\/Booking\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/,
    (res, [id], q) => {
      const b = bookings.find(x => x.id === id);
      if (!b) return problem(res, 404, 'Not Found', 'booking not found');
      const uid = q.get('userId');
      if (uid && b.userId !== uid) return problem(res, 403, 'Forbidden', 'not your booking');
      json(res, 200, {
        principal: { priority: false, recoveryRetries: 0, createdAt: new Date().toISOString(), ...b },
        user: { id: b.userId, username: 'traveller', email: 'traveller@example.com' },
      });
    },
  ],
  ['GET', /^\/api\/v1\/Milestone$/, res => json(res, 200, [])],
  ['GET', /^\/api\/v1\/Booking\/stats$/, res => json(res, 200, [])],
];

// Page-group plugins: every other tests/mock-zinc/*.mjs that exports
// `routes` (same [method, regex, handler] shape, handler gets
// (res, params, searchParams, req) and may use the `json`/`problem`/`zincProblem`/`body`
// helpers passed via `helpers`) is mounted BEFORE the base routes, so a
// group owns its own file and never edits this one.
const here = dirname(fileURLToPath(import.meta.url));
for (const file of readdirSync(here)
  .filter(n => n.endsWith('.mjs') && n !== 'server.mjs')
  .sort()) {
  const mod = await import(pathToFileURL(join(here, file)).href);
  const extra =
    typeof mod.makeRoutes === 'function'
      ? mod.makeRoutes({ json, problem, zincProblem, body, USER_ID, hooks })
      : mod.routes;
  if (Array.isArray(extra)) {
    routes.unshift(...extra);
    console.log(`mock zinc: mounted ${extra.length} routes from ${file}`);
  }
}

// test hook (loading / failure screenshots and specs): POST /__mock/delay {ms, match, fail} slows every request whose
// path starts with `match` (several prefixes joined by "|") by `ms`, and answers it with a `fail` status problem (e.g. 500) when that is set.
let slow = { ms: 0, match: '', fail: 0 };

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'POST' && url.pathname === '/__mock/delay') {
    const b = (await body(req)) ?? {};
    slow = { ms: Number(b.ms) || 0, match: String(b.match ?? ''), fail: Number(b.fail) || 0 };
    return json(res, 200, { ok: true });
  }
  // test hook: POST /__mock/schedule/empty { date } makes `date` (dd-MM-yyyy) sell no ticket in either direction;
  // POST with no date lifts it. One day at a time: a new date replaces the old one.
  if (req.method === 'POST' && url.pathname === '/__mock/schedule/empty') {
    const b = (await body(req)) ?? {};
    soldOut.clear();
    if (b.date) soldOut.add(String(b.date));
    return json(res, 200, { ok: true, soldOut: [...soldOut] });
  }
  if (
    (slow.ms > 0 || slow.fail) &&
    !url.pathname.startsWith('/__mock') &&
    slow.match.split('|').some(m => url.pathname.startsWith(m))
  ) {
    if (slow.ms > 0) await new Promise(r => setTimeout(r, slow.ms));
    if (slow.fail) return problem(res, slow.fail, 'Mock Failure', 'the mock was told to fail this request');
  }
  for (const [method, pattern, handler] of routes) {
    const m = req.method === method && url.pathname.match(pattern);
    if (m) {
      try {
        return await handler(res, m.slice(1).map(decodeURIComponent), url.searchParams, req);
      } catch (e) {
        return problem(res, 500, 'Mock Error', String(e));
      }
    }
  }
  problem(res, 404, 'Not Found', `mock zinc has no ${req.method} ${url.pathname}`);
}).listen(PORT, () => console.log(`mock zinc on http://localhost:${PORT}`));
