/**
 * PayNow mock zinc routes (docs/contributor/payment/features/paynow-orders.mdx and
 * surfaces/paynow-profile-endpoints.mdx), auto-mounted by server.mjs: the payout profile
 * (GET / PUT / DELETE User/{id}/paynow) and PayNow orders (POST Booking/{user}/paynow-orders, GET and cancel by id).
 *
 * The feature flags are the ones GET Payment/features serves (cards.mjs): `payNowEnabled` (profile, order reads)
 * and `payNowBookings` (creating an order), both true here; switch them with `POST /__mock/cards/reset {features}`.
 * An order's lines are checked by the cart mock (cart.mjs, `hooks.cart`), so the problems and the multi-trip rule match
 * submit-lines; `paynow_profile_required`, `paynow_unavailable` and the Idempotency-Key rules are added here.
 *
 * An order is NOT moved by a timer: a test pays or expires it. The only automatic moves are lazy, on a GET:
 * `autoPayMs` (Paid that many ms after creation) and an `expiresAt` that has passed (Expired).
 *
 * Test hooks:
 *  - GET  /__mock/paynow          { orders, requests, profile, ttlSeconds, autoPayMs, failNext, loseAnswer }
 *  - POST /__mock/paynow/reset    { profile?: { legalName, phone } | null, ttlSeconds?, autoPayMs?, failNext?, loseAnswer? }
 *      back to the defaults (no profile, ttl 600 s, no auto pay) and removes the bookings PayNow orders made
 *      profile: preseed the viewer's PayNow profile (null / left out = none)
 *      ttlSeconds: how long a new order's QR stays payable (default 600)
 *      autoPayMs: > 0 makes every NEW order Paid that many ms after it was made (checked on GET)
 *      failNext: the NEXT order answers 502 paynow_unavailable (no order, no bookings; the flag is then cleared)
 *      loseAnswer: the NEXT order is made (order + bookings), then answers 503 (a re-send with the same key replays it)
 *  - POST /__mock/paynow/pay      { orderId? }  (default: the latest order) AwaitingPayment -> Paid, bookings -> Pending
 *      (an Expired / Cancelled order becomes LatePaid and its bookings stay Cancelled, like zinc)
 *  - POST /__mock/paynow/expire   { orderId? }  AwaitingPayment -> Expired, bookings -> Cancelled
 */
export const DEFAULT_TTL_SECONDS = 600;
export const PHONE_MESSAGE = 'Enter a Singapore mobile number (8 digits, starts with 8 or 9)';
export const NAME_MESSAGE = 'Enter your full legal name as shown on your bank account';

/** zinc's phone rule: spaces and dashes dropped, optional 65 / +65, 8 digits starting 8 or 9 -> +65XXXXXXXX (else null). */
export function normalisePhone(raw) {
  if (typeof raw !== 'string') return null;
  const m = /^(?:\+?65)?([89]\d{7})$/.exec(raw.replace(/[\s-]/g, ''));
  return m ? `+65${m[1]}` : null;
}

/** zinc's legal name rule: trimmed, whitespace runs -> one space, 2 to 140 code points, letters / marks / space . , ' - / @ ( ), one letter at least (else null). */
export function normaliseLegalName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().replace(/\s+/g, ' ');
  const length = [...name].length;
  if (length < 2 || length > 140) return null;
  if (!/^[\p{L}\p{M} .,'\-/@()]+$/u.test(name) || !/\p{L}/u.test(name)) return null;
  return name;
}

const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

// CRC-16/CCITT-FALSE, the checksum that ends every EMV payload
function crc16(text) {
  let crc = 0xffff;
  for (const ch of text) {
    crc ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** An EMV-looking PayNow payload with a valid checksum, unique per order (the reference carries the order id). */
export function fakeQr(orderId, total, expiresAt) {
  const merchant =
    tlv('00', 'SG.PAYNOW') +
    tlv('01', '2') +
    tlv('02', 'MOCKZINC01') +
    tlv('03', '0') +
    tlv('04', expiresAt.slice(0, 10).replaceAll('-', ''));
  const head =
    tlv('00', '01') +
    tlv('01', '12') +
    tlv('26', merchant) +
    tlv('52', '0000') +
    tlv('53', '702') +
    tlv('54', total) +
    tlv('58', 'SG') +
    tlv('59', 'MOCK ZINC') +
    tlv('60', 'Singapore') +
    tlv('62', tlv('01', `ssn_${orderId.slice(0, 18)}`)) +
    '6304';
  return head + crc16(head);
}

export function makeRoutes({ json, problem, zincProblem, body, hooks, bookings }) {
  let profile = null;
  let ttlSeconds = DEFAULT_TTL_SECONDS;
  let autoPayMs = 0;
  let failNext = false;
  let loseAnswer = false;
  let seq = 0;
  // every order, oldest first: { order (the PayNowOrderRes as served), payAt (ms or null), userId, key, hash }
  const orders = [];
  const requests = [];
  // per user + key: the order the key made and the body it was made for
  const keyed = new Map();

  const features = () => hooks?.features?.() ?? {};
  const off = res => problem(res, 404, 'Feature disabled', 'payment.payNow');
  const log = (req, b) =>
    requests.push({
      method: req.method,
      path: req.url,
      ...(req.headers['idempotency-key'] === undefined ? {} : { key: req.headers['idempotency-key'] }),
      ...(b === undefined ? {} : { body: b }),
    });

  const reset = (b = {}) => {
    // the bookings an earlier test's orders made are forgotten (a passenger is not "already booked" by them)
    for (const o of orders)
      for (const id of o.order.bookingIds) {
        hooks?.cart?.made.delete(id);
        const at = bookings.findIndex(x => x.id === id);
        if (at >= 0) bookings.splice(at, 1);
      }
    const p = b.profile;
    profile =
      p && typeof p === 'object'
        ? {
            legalName: normaliseLegalName(p.legalName) ?? p.legalName,
            phone: normalisePhone(p.phone) ?? p.phone,
            updatedAt: new Date().toISOString(),
          }
        : null;
    ttlSeconds = typeof b.ttlSeconds === 'number' && b.ttlSeconds > 0 ? b.ttlSeconds : DEFAULT_TTL_SECONDS;
    autoPayMs = typeof b.autoPayMs === 'number' && b.autoPayMs > 0 ? b.autoPayMs : 0;
    failNext = b.failNext === true;
    loseAnswer = b.loseAnswer === true;
    orders.length = 0;
    requests.length = 0;
    keyed.clear();
  };

  const setBookings = (order, status, paymentState) => {
    for (const id of order.bookingIds) {
      const booking = bookings.find(x => x.id === id);
      if (booking) Object.assign(booking, { status, paymentState });
    }
  };

  // the order moves, bookings with it (zinc: Paid -> Pending, Expired / Cancelled -> Cancelled)
  const markPaid = rec => {
    const { order } = rec;
    if (order.status === 'AwaitingPayment') {
      order.status = 'Paid';
      order.paidAt = new Date().toISOString();
      order.qrCode = null;
      setBookings(order, 'Pending', 'Paid');
    } else if (order.status === 'Expired' || order.status === 'Cancelled') {
      // money arrived after the QR closed: nothing is queued and every booking is owed back
      order.status = 'LatePaid';
      order.paidAt = new Date().toISOString();
      setBookings(order, 'Cancelled', 'Paid');
    }
  };
  const close = (rec, status) => {
    const { order } = rec;
    if (order.status !== 'AwaitingPayment') return;
    order.status = status;
    order.qrCode = null;
    setBookings(order, 'Cancelled', 'Unpaid');
  };
  // evaluated lazily on every read: the auto pay, else the expiry
  const refresh = rec => {
    if (rec.order.status !== 'AwaitingPayment') return rec.order;
    const now = Date.now();
    const expires = Date.parse(rec.order.expiresAt);
    if (rec.payAt !== null && now >= rec.payAt && rec.payAt <= expires) markPaid(rec);
    else if (now > expires) close(rec, 'Expired');
    return rec.order;
  };

  const find = (userId, orderId) => orders.find(r => r.userId === userId && r.order.orderId === orderId);
  const latest = orderId => (orderId ? orders.find(r => r.order.orderId === orderId) : orders.at(-1));

  const submissionProblem = (res, status, code, detail, lines) =>
    hooks.cart.submissionProblem(res, status, code, detail, lines);

  const noStore = (res, status, payload) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(payload === undefined ? undefined : JSON.stringify(payload));
  };
  const profileBody = () => ({ ...profile, masked: false });

  async function createOrder(res, userId, req) {
    const b = await body(req);
    const key = req.headers['idempotency-key'] ?? '';
    log(req, b);
    const f = features();
    if (!f.payNowEnabled || !f.payNowBookings) return off(res);
    // like zinc, more than one line needs the multi-trip flag; one line works without it
    if ((b?.lines?.length ?? 0) > 1 && !f.multiTripSubmit)
      return problem(res, 404, 'Feature disabled', 'booking.multiTripSubmit');
    if (key.length < 1 || key.length > 128)
      return submissionProblem(res, 400, 'invalid_idempotency_key', 'Supply an Idempotency-Key of 1 to 128 characters');
    const hash = JSON.stringify(b);
    const stored = keyed.get(`${userId}:${key}`);
    if (stored) {
      if (stored.hash !== hash)
        return submissionProblem(res, 409, 'idempotency_conflict', 'Idempotency-Key was used for a different request');
      return json(res, 200, refresh(stored.rec));
    }
    if (!hooks.cart.countOk(res, b?.lines)) return;
    if (b.lines.some(l => typeof l.expectedCost !== 'string') || typeof b.expectedTotal !== 'string')
      return submissionProblem(res, 400, 'invalid_quote', 'Confirm the cost of each separate booking and the total');
    if (!profile)
      return submissionProblem(res, 422, 'paynow_profile_required', 'Save your PayNow details first, then try again');
    const quote = hooks.cart.evaluate(userId, b.lines);
    if (quote.lines.some(l => l.problems.length > 0))
      return submissionProblem(res, 422, 'line_problems', 'Cannot create these separate bookings', quote.lines);
    if (quote.total !== b.expectedTotal)
      return submissionProblem(
        res,
        422,
        'price_changed',
        'The total for these separate bookings has changed',
        quote.lines,
      );
    if (failNext) {
      failNext = false;
      return submissionProblem(
        res,
        502,
        'paynow_unavailable',
        'PayNow is not available right now, nothing was charged',
      );
    }
    seq += 1;
    const orderId = crypto.randomUUID();
    const now = Date.now();
    const expiresAt = new Date(now + ttlSeconds * 1000).toISOString();
    const total = Number(quote.total).toFixed(2);
    const ids = b.lines.map(l => {
      const booking = {
        id: crypto.randomUUID(),
        userId,
        status: 'AwaitingPayment',
        paymentMethod: 'paynow',
        paymentState: 'AwaitingPayment',
        refundState: 'None',
        paynowOrderId: orderId,
        date: l.date,
        time: l.time,
        direction: l.direction,
        passenger: l.passenger,
        priority: l.priority === true,
      };
      bookings.push(booking);
      hooks.cart.made.add(booking.id);
      return booking.id;
    });
    const order = {
      orderId,
      userId,
      status: 'AwaitingPayment',
      bookingIds: ids,
      lineCount: ids.length,
      total,
      currency: 'SGD',
      expiresAt,
      qrCode: fakeQr(orderId, total, expiresAt),
      qrPageUrl: `https://mock.zinc/pa/redirect/sg/${orderId}`,
      intentId: `int_mock_pn_${seq}`,
      clientSecret: `cs_mock_pn_${seq}`,
      payee: { legalName: profile.legalName, phone: profile.phone },
      paidAt: null,
      message: quote.message,
    };
    const rec = {
      order,
      userId,
      key,
      hash,
      createdAt: new Date(now).toISOString(),
      payAt: autoPayMs > 0 ? now + autoPayMs : null,
    };
    orders.push(rec);
    keyed.set(`${userId}:${key}`, { hash, rec });
    if (loseAnswer) {
      loseAnswer = false;
      return zincProblem(res, 503, 'paynow_gateway_unavailable', 'Unavailable', 'the answer was lost');
    }
    return json(res, 201, order);
  }

  const orderOr404 = (res, userId, orderId) => {
    const rec = find(userId, orderId);
    if (!rec) problem(res, 404, 'Not Found', 'PayNow order not found');
    return rec;
  };

  return [
    [
      'GET',
      /^\/__mock\/paynow$/,
      res =>
        json(res, 200, {
          orders: orders.map(r => ({ ...r.order, key: r.key, createdAt: r.createdAt })),
          requests,
          profile,
          ttlSeconds,
          autoPayMs,
          failNext,
          loseAnswer,
        }),
    ],
    [
      'POST',
      /^\/__mock\/paynow\/reset$/,
      async (res, _p, _q, req) => {
        reset((await body(req)) ?? {});
        json(res, 200, { ok: true });
      },
    ],
    [
      'POST',
      /^\/__mock\/paynow\/pay$/,
      async (res, _p, _q, req) => {
        const rec = latest(((await body(req)) ?? {}).orderId);
        if (!rec) return problem(res, 404, 'Not Found', 'no PayNow order to pay');
        refresh(rec);
        markPaid(rec);
        json(res, 200, rec.order);
      },
    ],
    [
      'POST',
      /^\/__mock\/paynow\/expire$/,
      async (res, _p, _q, req) => {
        const rec = latest(((await body(req)) ?? {}).orderId);
        if (!rec) return problem(res, 404, 'Not Found', 'no PayNow order to expire');
        refresh(rec);
        close(rec, 'Expired');
        json(res, 200, rec.order);
      },
    ],

    [
      'POST',
      /^\/api\/v1\/Booking\/([^/]+)\/paynow-orders$/,
      async (res, [userId], _q, req) => createOrder(res, userId, req),
    ],
    [
      'GET',
      /^\/api\/v1\/Booking\/([^/]+)\/paynow-orders\/([^/]+)$/,
      (res, [userId, orderId], _q, req) => {
        log(req);
        if (!features().payNowEnabled) return off(res);
        const rec = orderOr404(res, userId, orderId);
        if (rec) json(res, 200, refresh(rec));
      },
    ],
    [
      'POST',
      /^\/api\/v1\/Booking\/([^/]+)\/paynow-orders\/([^/]+)\/cancel$/,
      (res, [userId, orderId], _q, req) => {
        log(req);
        if (!features().payNowEnabled) return off(res);
        const rec = orderOr404(res, userId, orderId);
        if (!rec) return;
        // a payment that won the race stays Paid; closing is a no-op on any other status
        refresh(rec);
        close(rec, 'Cancelled');
        json(res, 200, rec.order);
      },
    ],

    [
      'GET',
      /^\/api\/v1\/User\/([^/]+)\/paynow$/,
      (res, _p, _q, req) => {
        log(req);
        if (!features().payNowEnabled) return off(res);
        if (!profile) return problem(res, 404, 'Not Found', 'No PayNow details saved');
        noStore(res, 200, profileBody());
      },
    ],
    [
      'PUT',
      /^\/api\/v1\/User\/([^/]+)\/paynow$/,
      async (res, _p, _q, req) => {
        const b = await body(req);
        log(req, b);
        if (!features().payNowEnabled) return off(res);
        const legalName = normaliseLegalName(b?.legalName);
        const phone = normalisePhone(b?.phone);
        if (legalName === null || phone === null) {
          const errors = {
            ...(legalName === null ? { legalName: [NAME_MESSAGE] } : {}),
            ...(phone === null ? { phone: [PHONE_MESSAGE] } : {}),
          };
          return noStore(res, 400, {
            type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
            title: 'One or more validation errors occurred.',
            status: 400,
            traceId: 'mock-trace',
            errors,
          });
        }
        profile = { legalName, phone, updatedAt: new Date().toISOString() };
        noStore(res, 200, profileBody());
      },
    ],
    [
      'DELETE',
      /^\/api\/v1\/User\/([^/]+)\/paynow$/,
      (res, _p, _q, req) => {
        log(req);
        if (!features().payNowEnabled) return off(res);
        profile = null;
        noStore(res, 204);
      },
    ],
  ];
}
