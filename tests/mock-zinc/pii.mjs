// Mock zinc for PII masking (contract v1). Auto-mounted by server.mjs.
//
// What real zinc does, and so what this mock does:
//  - A caller with the admin role gets every OTHER user's personal data MASKED (names, passport numbers, emails).
//    The owner of the data (a customer, or an admin looking at their own account) always gets it unmasked.
//  - POST /api/v1/User(s)/{userId}/pii/reveal: the staff member types the username exactly as the customer gave it
//    in their support request; only on an exact match does the server return that ONE user's unmasked bundle.
//    Every attempt (success, mismatch, rate limited) is written to the audit log; 5 attempts / 10 minutes / admin.
//  - GET /api/v1/Admin/pii-audit lists the audit rows (ids and usernames only, never personal data).
//
// The mask functions are pure and mirror zinc's exactly so e2e proves the formats. Stable (same input -> same
// output), never reversible, unicode-safe (code points, not UTF-16 units) and never throw.

// Mirrors zinc's Domain/Pii/PiiMask.cs (AtomiCloud/nitrite.zinc PR 36) 1:1, table for table. Characters are counted
// as text elements (grapheme clusters), so a surrogate pair or an accented letter is never split.
const stars = n => '*'.repeat(Math.max(0, n));
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const elements = v => (typeof v === 'string' && v !== '' ? Array.from(segmenter.segment(v), x => x.segment) : []);
const words = v =>
  (typeof v === 'string' ? v : '')
    .split(/\s+/u)
    .map(w => w.trim())
    .filter(w => w !== '');

/** LIM MEI LING -> LIM M** L***; a single word keeps its first character and at least three stars. */
export function maskName(value) {
  const ws = words(value);
  if (ws.length === 0) return '';
  if (ws.length === 1) {
    const c = elements(ws[0]);
    return c[0] + stars(Math.max(c.length - 1, 3));
  }
  const [first, ...rest] = ws;
  // a one-letter later word is a single star; longer ones keep their first character
  return [
    first,
    ...rest.map(w => (elements(w).length === 1 ? '*' : elements(w)[0] + stars(elements(w).length - 1))),
  ].join(' ');
}

/** E7612341B -> E76****1B; shorter than 6 characters keeps only the first one. */
export function maskPassport(value) {
  const c = elements(typeof value === 'string' ? value.trim() : '');
  if (c.length === 0) return '';
  if (c.length < 6) return c[0] + stars(Math.max(c.length - 1, 1));
  return c.slice(0, 3).join('') + stars(c.length - 5) + c.slice(-2).join('');
}

const isDomain = domain =>
  domain.length > 0 &&
  domain.length <= 253 &&
  domain
    .split('.')
    .every(
      label =>
        label.length > 0 &&
        label.length <= 63 &&
        !label.startsWith('-') &&
        !label.endsWith('-') &&
        /^[\p{L}\p{Nd}-]+$/u.test(label),
    );

/** john@example.com -> j***@e***.com; not shaped like an email -> first character and '***'. */
export function maskEmail(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text === '') return '';
  const at = text.lastIndexOf('@');
  if (at <= 0 || at === text.length - 1) return elements(text)[0] + '***';
  const local = elements(text.slice(0, at));
  const domain = text.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  // the WHOLE domain must be well formed before any of its labels is shown
  if (!isDomain(domain)) return local[0] + '***@***';
  const host = elements(dot > 0 ? domain.slice(0, dot) : domain);
  const tld = dot > 0 && dot < domain.length - 1 ? domain.slice(dot) : '';
  return local[0] + '***@' + host[0] + '***' + tld;
}

/** +6591234567 -> +659*****67: a leading '+', up to 3 country-code digits and the last two characters stay. */
export function maskPhone(value) {
  const cleaned = Array.from(typeof value === 'string' ? value : '')
    .filter(ch => !/\s/u.test(ch) && !'-.()'.includes(ch))
    .join('');
  if (cleaned === '') return '';
  const plus = cleaned[0] === '+';
  const c = elements(plus ? cleaned.slice(1) : cleaned);
  const lead = plus ? '+' : '';
  if (c.length <= 4) return lead + stars(c.length);
  const tail = 2;
  let head = plus ? Math.min(3, Math.max(0, c.length - tail - 2)) : 0;
  let digits = 0;
  while (digits < head && /^\p{Nd}$/u.test(c[digits])) digits++;
  head = digits;
  return lead + c.slice(0, head).join('') + stars(c.length - head - tail) + c.slice(c.length - tail).join('');
}

/** The viewer of this mock is mock-user-0001; they are staff when AUTH_MOCK_ROLES has admin. */
export const VIEWER_ID = 'mock-user-0001';
export const viewerIsStaff = () => (process.env.AUTH_MOCK_ROLES ?? '').split(',').includes('admin');
/** Mask personal data of `subjectUserId` for this caller? (staff looking at somebody else's data). */
export const masksFor = subjectUserId => viewerIsStaff() && subjectUserId !== VIEWER_ID;

/** A booking as the caller may see it: passenger masked, and the ticket link only ever comes from a reveal. */
export const bookingFor = b =>
  masksFor(b.userId) ? { ...b, passenger: maskPassenger(b.passenger), ticketLink: null } : b;

/** Staff cannot search or sort on masked fields: zinc answers 400 (search by username / user id instead). */
export const staffSearchRefused = (res, problem, what) =>
  problem(res, 400, 'Bad Request', `staff cannot search or sort by ${what}: it is masked`);

export const maskPassenger = p => ({
  ...p,
  fullName: maskName(p.fullName),
  passportNumber: maskPassport(p.passportNumber),
});
/** A saved passenger as the caller may see it. */
export const passengerFor = (subjectUserId, p) => (masksFor(subjectUserId) ? maskPassenger(p) : p);
/** An email as the caller may see it; null stays null. */
export const emailFor = (subjectUserId, email) => (email && masksFor(subjectUserId) ? maskEmail(email) : email);

/**
 * What the reveal can read. Plugins that own personal data register themselves here (trips.mjs: bookings,
 * passengers, the booking owners) so the reveal bundle is the ONE user's data from the same fixtures.
 */
const sources = { users: [], bookings: [], passengers: [] };
export const piiSources = {
  /** [{ id, username, email }] */
  users: () => sources.users.flatMap(fn => fn()),
  /** [{ id, userId, passenger }] */
  bookings: () => sources.bookings.flatMap(fn => fn()),
  /** [{ id, userId, fullName, passportNumber, passportExpiry, gender }] */
  passengers: () => sources.passengers.flatMap(fn => fn()),
};
export const registerPiiSource = (name, fn) => {
  sources[name].push(fn);
};

/**
 * Scoped, audited access that needs NO username (same audit table): staff handling a manual payout or a booking
 * that needs its real values. `kind` is UsernameReveal | ManualPayout | BookingAccess | TicketRepair.
 */
export function auditScoped({ kind, subjectUserId, reason, outcome, withdrawalId = null, bookingId = null }) {
  audit.unshift({
    id: crypto.randomUUID(),
    kind,
    actorUserId: VIEWER_ID,
    actorUsername: 'traveller',
    subjectUserId,
    reason,
    outcome,
    withdrawalId,
    bookingId,
    createdAt: new Date().toISOString(),
  });
}
export const SCOPE_TTL_MS = 5 * 60_000;
export const scopeProblem = (json, res, scope, status) =>
  json(res, 409, {
    type: `https://mock.zinc/docs/mock/nitrite/zinc/api/v1/pii_scope_not_applicable`,
    title: 'Not applicable',
    status: 409,
    detail: `no scoped access while the status is ${status}`,
    traceId: 'mock-trace',
    data: { code: 'pii_scope_not_applicable', scope, status },
  });

export const REASON_CODES = ['support_request', 'refund_or_payout', 'ticket_issue', 'fraud_review', 'legal_request'];
export const REVEAL_WINDOW_MS = 10 * 60_000;
export const REVEAL_LIMIT = 5;
/** how long a reveal stays valid; a test can shorten it to watch the page re-mask */
let ttlMs = 5 * 60_000;
const attempts = [];
export const audit = [];

const problemBase = 'https://mock.zinc/docs/mock/nitrite/zinc/api/v1';

export function makeRoutes({ json, body, USER_ID }) {
  const viewerId = USER_ID ?? VIEWER_ID;
  const subjectOf = id => piiSources.users().find(u => u.id === id);
  const typed = (res, status, id, title, detail, data) =>
    json(res, status, {
      type: `${problemBase}/${id}`,
      title,
      status,
      detail,
      traceId: 'mock-trace',
      ...(data === undefined ? {} : { data }),
    });
  const record = (outcome, subjectUserId, reason) =>
    audit.unshift({
      id: crypto.randomUUID(),
      kind: 'UsernameReveal',
      withdrawalId: null,
      bookingId: null,
      actorUserId: viewerId,
      actorUsername: 'traveller',
      subjectUserId,
      reason,
      outcome,
      createdAt: new Date().toISOString(),
    });

  return [
    // test hook: forget attempts + audit, and optionally set how long a reveal lasts (ttlSeconds)
    [
      'POST',
      /^\/__mock\/pii\/reset$/,
      async (res, _m, _q, req) => {
        const b = (await body(req)) ?? {};
        attempts.length = 0;
        audit.length = 0;
        ttlMs = typeof b.ttlSeconds === 'number' ? b.ttlSeconds * 1000 : 5 * 60_000;
        json(res, 200, { ok: true });
      },
    ],
    [
      'POST',
      /^\/api\/v1(?:\.0)?\/Users?\/([^/]+)\/pii\/reveal$/,
      async (res, [subjectUserId], _q, req) => {
        if (!viewerIsStaff()) return typed(res, 403, 'unauthorized', 'Forbidden', 'admin only');
        const b = (await body(req)) ?? {};
        // the username is compared EXACTLY as typed (no trim, no case folding)
        const username = typeof b.username === 'string' ? b.username : '';
        const reason = typeof b.reason === 'string' ? b.reason : '';
        // rate limit: 5 attempts per admin per 10 minutes (the 6th is refused and still audited); revealing your OWN
        // data needs the exact username too and counts the same
        const now = Date.now();
        while (attempts.length > 0 && now - attempts[0] > REVEAL_WINDOW_MS) attempts.shift();
        if (attempts.length >= REVEAL_LIMIT) {
          record('RateLimited', subjectUserId, reason);
          res.setHeader('retry-after', '300');
          return typed(res, 429, 'reveal_rate_limited', 'Too many attempts', 'try again later', {
            code: 'reveal_rate_limited',
            retryAfterSeconds: 300,
            limit: REVEAL_LIMIT,
            windowMinutes: 10,
          });
        }
        attempts.push(now);
        // a malformed body counts toward the limit too (and is audited)
        if (username === '' || username.length > 256 || !REASON_CODES.includes(reason)) {
          record('Mismatch', subjectUserId, 'invalid_request');
          return typed(res, 400, 'validation_error', 'Invalid', 'a username and a reason code');
        }
        const subject = subjectOf(subjectUserId);
        // an unknown user answers exactly like a wrong username: no user enumeration
        if (!subject || subject.username !== username) {
          record('Mismatch', subjectUserId, reason);
          return typed(res, 403, 'reveal_username_mismatch', 'Username mismatch', 'username does not match', {
            code: 'reveal_username_mismatch',
          });
        }
        record('Success', subjectUserId, reason);
        json(res, 200, {
          subjectUserId,
          revealedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + ttlMs).toISOString(),
          email: subject?.email ?? null,
          bookings: piiSources
            .bookings()
            .filter(x => x.userId === subjectUserId)
            .map(x => ({
              bookingId: x.id,
              passengers: [
                {
                  fullName: x.passenger.fullName,
                  passportNumber: x.passenger.passportNumber,
                  passportExpiry: x.passenger.passportExpiry,
                },
              ],
              ticketLink: x.ticketLink ?? null,
            })),
          bookingsTruncated: false,
          passengers: piiSources
            .passengers()
            .filter(x => x.userId === subjectUserId)
            .map(x => ({
              id: x.id,
              fullName: x.fullName,
              passportNumber: x.passportNumber,
              passportExpiry: x.passportExpiry,
            })),
        });
      },
    ],
    [
      'GET',
      /^\/api\/v1(?:\.0)?\/Admin\/pii-audit$/,
      (res, _m, q) => {
        if (!viewerIsStaff()) return typed(res, 403, 'unauthorized', 'Forbidden', 'admin only');
        const pageSize = 50;
        const page = Math.max(1, Number(q.get('page') ?? 1));
        const rows = audit
          .filter(a => !q.get('subjectUserId') || a.subjectUserId === q.get('subjectUserId'))
          .filter(a => !q.get('actorUserId') || a.actorUserId === q.get('actorUserId'))
          .filter(a => !q.get('kind') || a.kind === q.get('kind'))
          .filter(a => !q.get('from') || a.createdAt >= q.get('from'))
          .filter(a => !q.get('to') || a.createdAt < q.get('to'));
        json(res, 200, {
          items: rows.slice((page - 1) * pageSize, page * pageSize),
          page,
          pageSize,
          total: rows.length,
        });
      },
    ],
  ];
}
