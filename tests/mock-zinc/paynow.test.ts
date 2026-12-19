/* eslint-disable @typescript-eslint/no-explicit-any -- a fake HTTP layer over untyped mock plugins (.mjs) */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRoutes as cardsRoutes } from './cards.mjs';
import { makeRoutes as cartRoutes } from './cart.mjs';
import { fakeQr, makeRoutes as paynowRoutes, normaliseLegalName, normalisePhone } from './paynow.mjs';

const USER = 'mock-user-0001';
const PAYNOW_ON = { payNowEnabled: true, payNowBookings: true };
const NAME_MESSAGE = 'Enter your full legal name as shown on your bank account';
const PHONE_MESSAGE = 'Enter a Singapore mobile number (8 digits, starts with 8 or 9)';

type Reply = { status: number; headers: Record<string, string>; body: any };
type Route = [string, RegExp, (res: unknown, params: string[], q: URLSearchParams, req: unknown) => unknown];

/** The same helpers server.mjs hands to a plugin, over a fake request / response pair. */
function boot() {
  const bookings: any[] = [];
  const hooks: any = { card: () => ({ ok: true }), purchased: () => {}, boostFee: () => 3, boostGuard: () => null };
  const json = (res: any, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const problem = (res: any, status: number, title: string, detail: string) =>
    json(res, status, { status, title, detail });
  const zincProblem = (res: any, status: number, id: string, title: string, detail: string, data?: unknown) =>
    json(res, status, { type: `https://mock.zinc/docs/mock/nitrite/zinc/api/v1/${id}`, title, status, detail, data });
  const body = async (req: any) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c);
    return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null;
  };
  const price = (date: string, direction: string, time: string) => ({ final: time >= '18:00:00' ? 14 : 12 });
  const helpers = {
    json,
    problem,
    zincProblem,
    body,
    USER_ID: USER,
    hooks,
    price,
    bookings,
    TIMINGS: { WToJ: ['08:30:00', '09:30:00', '18:00:00'], JToW: ['05:00:00', '06:00:00'] },
  };
  const routes: Route[] = [];
  // server.mjs mounts the plugins in file order, each in front of the earlier ones
  for (const make of [cardsRoutes, cartRoutes, paynowRoutes]) routes.unshift(...(make(helpers) as Route[]));

  async function call(method: string, path: string, data?: unknown, headers: Record<string, string> = {}) {
    const url = new URL(path, 'http://localhost');
    const text = data === undefined ? [] : [Buffer.from(JSON.stringify(data))];
    const req = Object.assign(
      (async function* () {
        yield* text;
      })(),
      { method, url: path, headers },
    );
    const reply: Reply = { status: 0, headers: {}, body: undefined };
    const res = {
      writeHead(status: number, h: Record<string, string>) {
        reply.status = status;
        reply.headers = h;
      },
      end(text?: string) {
        reply.body = text ? JSON.parse(text) : undefined;
      },
    };
    for (const [m, pattern, handler] of routes) {
      const hit = method === m && url.pathname.match(pattern);
      if (hit) {
        await handler(res, hit.slice(1).map(decodeURIComponent), url.searchParams, req);
        return reply;
      }
    }
    throw new Error(`no route for ${method} ${path}`);
  }
  return { call, bookings };
}

const line = (over: Record<string, unknown> = {}) => ({
  date: '2026-12-24',
  time: '08:30:00',
  direction: 'WToJ',
  passenger: { fullName: 'TAN AH KOW', gender: 'M', passportExpiry: '2031-08-14', passportNumber: 'K1234567A' },
  priority: false,
  expectedCost: '12',
  ...over,
});
const order = (over: Record<string, unknown> = {}) => ({ lines: [line()], expectedTotal: '12', ...over });
const PROFILE = { legalName: 'Tan Wei Ming', phone: '91234567' };

describe('mock zinc paynow: the payout profile', () => {
  let t: ReturnType<typeof boot>;
  beforeEach(async () => {
    t = boot();
    await t.call('POST', '/__mock/cards/reset', { features: PAYNOW_ON });
    await t.call('POST', '/__mock/paynow/reset', {});
  });

  it('answers 404 when no profile is saved', async () => {
    // Arrange: a fresh mock has none
    // Act
    const r = await t.call('GET', `/api/v1/User/${USER}/paynow`);
    // Assert
    expect(r.status).toBe(404);
  });

  it('saves a profile with the phone and name normalised, unmasked and never cached', async () => {
    // Arrange
    const data = { legalName: '  Tan   Wei Ming ', phone: '+65 9123-4567' };
    // Act
    const put = await t.call('PUT', `/api/v1/User/${USER}/paynow`, data);
    const get = await t.call('GET', `/api/v1/User/${USER}/paynow`);
    // Assert
    expect(put.status).toBe(200);
    expect(put.headers['cache-control']).toBe('no-store');
    expect(put.body).toMatchObject({ legalName: 'Tan Wei Ming', phone: '+6591234567', masked: false });
    expect(put.body.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(get.body).toEqual(put.body);
  });

  it('rejects a bad phone and a bad name with zinc field messages', async () => {
    // Arrange
    const data = { legalName: 'R2D2', phone: '71234567' };
    // Act
    const r = await t.call('PUT', `/api/v1/User/${USER}/paynow`, data);
    // Assert
    expect(r.status).toBe(400);
    expect(r.body.errors).toEqual({ legalName: [NAME_MESSAGE], phone: [PHONE_MESSAGE] });
  });

  it('reports only the field that is wrong', async () => {
    // Arrange
    const data = { legalName: 'Tan Wei Ming', phone: '912345' };
    // Act
    const r = await t.call('PUT', `/api/v1/User/${USER}/paynow`, data);
    // Assert
    expect(r.body.errors).toEqual({ phone: [PHONE_MESSAGE] });
  });

  it('deletes with 204, also when there was none', async () => {
    // Arrange
    await t.call('PUT', `/api/v1/User/${USER}/paynow`, PROFILE);
    // Act
    const first = await t.call('DELETE', `/api/v1/User/${USER}/paynow`);
    const again = await t.call('DELETE', `/api/v1/User/${USER}/paynow`);
    const get = await t.call('GET', `/api/v1/User/${USER}/paynow`);
    // Assert
    expect([first.status, again.status, get.status]).toEqual([204, 204, 404]);
  });

  it('preseeds a profile through the reset hook', async () => {
    // Arrange
    await t.call('POST', '/__mock/paynow/reset', { profile: PROFILE });
    // Act
    const r = await t.call('GET', `/api/v1/User/${USER}/paynow`);
    // Assert
    expect(r.body).toMatchObject({ legalName: 'Tan Wei Ming', phone: '+6591234567', masked: false });
  });

  it('answers 404 Feature disabled when payNowEnabled is off', async () => {
    // Arrange
    await t.call('POST', '/__mock/cards/reset', { features: { ...PAYNOW_ON, payNowEnabled: false } });
    // Act
    const r = await t.call('GET', `/api/v1/User/${USER}/paynow`);
    // Assert
    expect(r.status).toBe(404);
    expect(r.body.title).toBe('Feature disabled');
  });
});

describe('mock zinc paynow: normalisation', () => {
  it.each([
    ['91234567', '+6591234567'],
    ['+6591234567', '+6591234567'],
    ['6591234567', '+6591234567'],
    ['+65 9123 4567', '+6591234567'],
    ['9123-4567', '+6591234567'],
    ['81234567', '+6581234567'],
  ])('normalises the phone %s', (raw, expected) => {
    // Arrange: the raw value
    // Act
    const phone = normalisePhone(raw);
    // Assert
    expect(phone).toBe(expected);
  });

  it.each(['71234567', '9123456', '912345678', '+6691234567', 'abcdefgh', '', null, 91234567])(
    'rejects the phone %s',
    raw => {
      // Arrange: the raw value
      // Act
      const phone = normalisePhone(raw);
      // Assert
      expect(phone).toBeNull();
    },
  );

  it.each([
    ['  Tan   Wei   Ming ', 'Tan Wei Ming'],
    ["D'Souza-O'Neil (Jr.), a/l @ b", "D'Souza-O'Neil (Jr.), a/l @ b"],
    ['李 小龍', '李 小龍'],
    ['Zoë Ñandú', 'Zoë Ñandú'],
  ])('keeps the legal name %s', (raw, expected) => {
    // Arrange: the raw value
    // Act
    const name = normaliseLegalName(raw);
    // Assert
    expect(name).toBe(expected);
  });

  it.each(['A', '', '   ', 'R2D2', 'Tan <Wei>', '. , -', 'x'.repeat(141), 7, undefined])(
    'rejects the legal name %s',
    raw => {
      // Arrange: the raw value
      // Act
      const name = normaliseLegalName(raw as string);
      // Assert
      expect(name).toBeNull();
    },
  );

  it('counts a letter outside the BMP once', () => {
    // Arrange: 140 mathematical bold letters are 140 code points but 280 UTF-16 units
    const raw = '𝐀'.repeat(140);
    // Act
    const name = normaliseLegalName(raw);
    // Assert
    expect(name).toBe(raw);
  });

  it('makes a unique EMV-looking QR with a valid checksum', () => {
    // Arrange
    const a = fakeQr('11111111-1111-4111-8111-111111111111', '12.00', '2026-12-24T01:00:00.000Z');
    const b = fakeQr('22222222-2222-4222-8222-222222222222', '12.00', '2026-12-24T01:00:00.000Z');
    // Act
    const crc = (text: string) => {
      let c = 0xffff;
      for (const ch of text) {
        c ^= ch.charCodeAt(0) << 8;
        for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
      }
      return c.toString(16).toUpperCase().padStart(4, '0');
    };
    // Assert
    expect(a).toMatch(/^00020101021226\d{2}0009SG\.PAYNOW/);
    expect(a.slice(-4)).toBe(crc(a.slice(0, -4)));
    expect(a).not.toBe(b);
  });
});

describe('mock zinc paynow: orders', () => {
  let t: ReturnType<typeof boot>;
  const create = (data: unknown = order(), key: string | null = 'k1') =>
    t.call('POST', `/api/v1/Booking/${USER}/paynow-orders`, data, key === null ? {} : { 'idempotency-key': key });
  const read = (id: string) => t.call('GET', `/api/v1/Booking/${USER}/paynow-orders/${id}`);
  const hook = () => t.call('GET', '/__mock/paynow');

  beforeEach(async () => {
    t = boot();
    await t.call('POST', '/__mock/cards/reset', { features: { ...PAYNOW_ON, multiTripSubmit: true } });
    await t.call('POST', '/__mock/cart/reset', {});
    await t.call('POST', '/__mock/paynow/reset', { profile: PROFILE });
  });
  afterEach(() => vi.useRealTimers());

  it('creates an order with its bookings waiting for payment', async () => {
    // Arrange: a profile is saved
    // Act
    const r = await create();
    // Assert
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      userId: USER,
      status: 'AwaitingPayment',
      lineCount: 1,
      total: '12.00',
      currency: 'SGD',
      paidAt: null,
      message: '1 separate bookings',
      payee: { legalName: 'Tan Wei Ming', phone: '+6591234567' },
    });
    expect(r.body.bookingIds).toHaveLength(1);
    expect(r.body.qrCode).toMatch(/^000201/);
    expect(r.body.qrPageUrl).toMatch(/^https:\/\//);
    expect(r.body.intentId).toMatch(/^int_/);
    expect(r.body.clientSecret).toBeTruthy();
    expect(Date.parse(r.body.expiresAt) - Date.now()).toBeGreaterThan(590_000);
    expect(t.bookings).toMatchObject([
      { id: r.body.bookingIds[0], status: 'AwaitingPayment', paymentMethod: 'paynow' },
    ]);
  });

  it('prices several lines as one order', async () => {
    // Arrange
    const data = order({
      lines: [
        line(),
        line({ time: '18:00:00', expectedCost: '14', passenger: { ...line().passenger, passportNumber: 'E7654321B' } }),
      ],
      expectedTotal: '26',
    });
    // Act
    const r = await create(data);
    // Assert
    expect(r.body).toMatchObject({ lineCount: 2, total: '26.00' });
    expect(r.body.bookingIds).toHaveLength(2);
  });

  it('replays the same order for the same key and body', async () => {
    // Arrange
    const first = await create();
    // Act
    const again = await create();
    // Assert
    expect(again.status).toBe(200);
    expect(again.body.orderId).toBe(first.body.orderId);
    expect(t.bookings).toHaveLength(1);
  });

  it('answers 409 idempotency_conflict for the same key with another body', async () => {
    // Arrange
    await create();
    // Act
    const r = await create(order({ lines: [line({ date: '2026-12-25' })] }));
    // Assert
    expect(r.status).toBe(409);
    expect(r.body.data.code).toBe('idempotency_conflict');
  });

  it.each([null, '', 'k'.repeat(129)])('answers 400 invalid_idempotency_key for the key %s', async key => {
    // Arrange: a bad key
    // Act
    const r = await create(order(), key);
    // Assert
    expect(r.status).toBe(400);
    expect(r.body.data.code).toBe('invalid_idempotency_key');
  });

  it('answers 400 invalid_quote when the expected cost is missing', async () => {
    // Arrange
    const data = order({ expectedTotal: undefined });
    // Act
    const r = await create(data);
    // Assert
    expect(r.status).toBe(400);
    expect(r.body.data.code).toBe('invalid_quote');
  });

  it.each([[[]], [Array.from({ length: 11 }, () => line())]])('answers 400 too_many_lines for %#', async lines => {
    // Arrange
    const data = order({ lines });
    // Act
    const r = await create(data);
    // Assert
    expect(r.status).toBe(400);
    expect(r.body.data.code).toBe('too_many_lines');
  });

  it('answers 422 paynow_profile_required when no profile is saved', async () => {
    // Arrange
    await t.call('DELETE', `/api/v1/User/${USER}/paynow`);
    // Act
    const r = await create();
    // Assert
    expect(r.status).toBe(422);
    expect(r.body.data).toMatchObject({ code: 'paynow_profile_required', lines: [] });
    expect(t.bookings).toHaveLength(0);
  });

  it('answers 422 price_changed when the total moved', async () => {
    // Arrange
    await t.call('POST', '/__mock/cart/reset', { bump: 1 });
    // Act
    const r = await create();
    // Assert
    expect(r.status).toBe(422);
    expect(r.body.data.code).toBe('price_changed');
    expect(t.bookings).toHaveLength(0);
  });

  it('answers 422 line_problems with the problem codes per line', async () => {
    // Arrange: 22:30 JToW never runs in the mock timetable, and 06:00 runs
    const data = order({ lines: [line({ direction: 'JToW', time: '22:30:00' })] });
    // Act
    const r = await create(data);
    // Assert
    expect(r.status).toBe(422);
    expect(r.body.data.code).toBe('line_problems');
    expect(r.body.data.lines[0].problems).toContain('not_running');
  });

  it('holds the passenger: a second order for the same train is already_booked until the first closes', async () => {
    // Arrange
    const first = await create();
    // Act
    const second = await create(order(), 'k2');
    await t.call('POST', `/api/v1/Booking/${USER}/paynow-orders/${first.body.orderId}/cancel`);
    const third = await create(order(), 'k3');
    // Assert
    expect(second.status).toBe(422);
    expect(second.body.data.lines[0].problems).toContain('already_booked');
    expect(third.status).toBe(201);
  });

  it('answers 404 for more than one line without the multi-trip flag, but one line works', async () => {
    // Arrange
    await t.call('POST', '/__mock/cards/reset', { features: { ...PAYNOW_ON, multiTripSubmit: false } });
    const two = order({ lines: [line(), line()], expectedTotal: '24' });
    // Act
    const many = await create(two);
    const single = await create(order(), 'k2');
    // Assert
    expect(many.status).toBe(404);
    expect(single.status).toBe(201);
  });

  it('answers 404 Feature disabled when payNowBookings is off', async () => {
    // Arrange
    await t.call('POST', '/__mock/cards/reset', { features: { ...PAYNOW_ON, payNowBookings: false } });
    // Act
    const r = await create();
    // Assert
    expect(r.status).toBe(404);
    expect(r.body.title).toBe('Feature disabled');
  });

  it('answers 502 paynow_unavailable once with failNext, creating nothing', async () => {
    // Arrange
    await t.call('POST', '/__mock/paynow/reset', { profile: PROFILE, failNext: true });
    // Act
    const failed = await create();
    const retried = await create(order(), 'k2');
    // Assert
    expect(failed.status).toBe(502);
    expect(failed.body.data.code).toBe('paynow_unavailable');
    expect(retried.status).toBe(201);
    expect(t.bookings).toHaveLength(1);
  });

  it('makes the order but loses the answer with loseAnswer, and the same key replays it', async () => {
    // Arrange
    await t.call('POST', '/__mock/paynow/reset', { profile: PROFILE, loseAnswer: true });
    // Act
    const lost = await create();
    const replay = await create();
    // Assert
    expect(lost.status).toBe(503);
    expect(t.bookings).toHaveLength(1);
    expect(replay.status).toBe(200);
    expect(replay.body.bookingIds).toEqual([t.bookings[0].id]);
  });

  it('reads an order back and 404s for an unknown one', async () => {
    // Arrange
    const made = await create();
    // Act
    const got = await read(made.body.orderId);
    const missing = await read('00000000-0000-4000-8000-000000000000');
    // Assert
    expect(got.body).toEqual(made.body);
    expect(missing.status).toBe(404);
  });

  it('does not pay by itself', async () => {
    // Arrange
    vi.useFakeTimers();
    const made = await create();
    // Act
    vi.advanceTimersByTime(300_000);
    const got = await read(made.body.orderId);
    // Assert
    expect(got.body.status).toBe('AwaitingPayment');
  });

  it('marks the latest order Paid through the hook, and its bookings Pending', async () => {
    // Arrange
    const made = await create();
    // Act
    const paid = await t.call('POST', '/__mock/paynow/pay', {});
    const got = await read(made.body.orderId);
    // Assert
    expect(paid.body.status).toBe('Paid');
    expect(got.body).toMatchObject({ status: 'Paid', qrCode: null });
    expect(Date.parse(got.body.paidAt)).not.toBeNaN();
    expect(t.bookings[0]).toMatchObject({ status: 'Pending', paymentState: 'Paid' });
  });

  it('pays a chosen order, not the latest', async () => {
    // Arrange
    const first = await create();
    await create(order({ lines: [line({ date: '2026-12-25' })] }), 'k2');
    // Act
    await t.call('POST', '/__mock/paynow/pay', { orderId: first.body.orderId });
    const orders = (await hook()).body.orders;
    // Assert
    expect(orders.map((o: any) => o.status)).toEqual(['Paid', 'AwaitingPayment']);
  });

  it('expires through the hook: bookings Cancelled, QR gone', async () => {
    // Arrange
    const made = await create();
    // Act
    await t.call('POST', '/__mock/paynow/expire', {});
    const got = await read(made.body.orderId);
    // Assert
    expect(got.body).toMatchObject({ status: 'Expired', qrCode: null });
    expect(t.bookings[0]).toMatchObject({ status: 'Cancelled', paymentState: 'Unpaid' });
  });

  it('expires by itself on a GET once expiresAt has passed', async () => {
    // Arrange
    vi.useFakeTimers();
    await t.call('POST', '/__mock/paynow/reset', { profile: PROFILE, ttlSeconds: 5 });
    const made = await create();
    // Act
    vi.advanceTimersByTime(4_000);
    const before = await read(made.body.orderId);
    vi.advanceTimersByTime(2_000);
    const after = await read(made.body.orderId);
    // Assert
    expect(before.body.status).toBe('AwaitingPayment');
    expect(after.body.status).toBe('Expired');
  });

  it('pays by itself autoPayMs after creation, on a GET', async () => {
    // Arrange
    vi.useFakeTimers();
    await t.call('POST', '/__mock/paynow/reset', { profile: PROFILE, autoPayMs: 2000 });
    const made = await create();
    // Act
    vi.advanceTimersByTime(1_000);
    const before = await read(made.body.orderId);
    vi.advanceTimersByTime(1_500);
    const after = await read(made.body.orderId);
    // Assert
    expect(before.body.status).toBe('AwaitingPayment');
    expect(after.body.status).toBe('Paid');
    expect(t.bookings[0].status).toBe('Pending');
  });

  it('cancels an open order: Cancelled, bookings Cancelled', async () => {
    // Arrange
    const made = await create();
    // Act
    const r = await t.call('POST', `/api/v1/Booking/${USER}/paynow-orders/${made.body.orderId}/cancel`);
    // Assert
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('Cancelled');
    expect(t.bookings[0].status).toBe('Cancelled');
  });

  it('returns a paid order unchanged on cancel (payment wins the race)', async () => {
    // Arrange
    const made = await create();
    await t.call('POST', '/__mock/paynow/pay', {});
    // Act
    const r = await t.call('POST', `/api/v1/Booking/${USER}/paynow-orders/${made.body.orderId}/cancel`);
    // Assert
    expect(r.body.status).toBe('Paid');
    expect(t.bookings[0].status).toBe('Pending');
  });

  it('makes an expired order LatePaid when it is paid afterwards, bookings staying Cancelled', async () => {
    // Arrange
    await create();
    await t.call('POST', '/__mock/paynow/expire', {});
    // Act
    const r = await t.call('POST', '/__mock/paynow/pay', {});
    // Assert
    expect(r.body.status).toBe('LatePaid');
    expect(t.bookings[0].status).toBe('Cancelled');
  });

  it('logs orders and requests with keys and bodies, and reset forgets them and their bookings', async () => {
    // Arrange
    const data = order();
    await create(data, 'the-key');
    // Act
    const logged = (await hook()).body;
    await t.call('POST', '/__mock/paynow/reset', {});
    const cleared = (await hook()).body;
    // Assert
    expect(logged.orders[0]).toMatchObject({ key: 'the-key', status: 'AwaitingPayment' });
    expect(logged.requests[0]).toMatchObject({ method: 'POST', key: 'the-key', body: data });
    expect(logged.profile).toMatchObject({ legalName: 'Tan Wei Ming', phone: '+6591234567' });
    expect(cleared).toMatchObject({ orders: [], requests: [], profile: null, ttlSeconds: 600, autoPayMs: 0 });
    expect(t.bookings).toHaveLength(0);
  });

  it('frees the passenger after reset so the same train can be booked again', async () => {
    // Arrange
    await create();
    await t.call('POST', '/__mock/paynow/reset', { profile: PROFILE });
    // Act
    const r = await create(order(), 'fresh');
    // Assert
    expect(r.status).toBe(201);
  });

  it('serves the PayNow flags as set by the features hook', async () => {
    // Arrange: cards reset in beforeEach, with the PayNow flags on
    // Act
    const r = await t.call('GET', '/api/v1/Payment/features');
    // Assert
    expect(r.body).toMatchObject({ payNowEnabled: true, payNowBookings: true });
  });
});

describe('mock zinc paynow: quote-lines', () => {
  it('quotes a PayNow cart without a saved card or the card flags, one line without multi-trip', async () => {
    // Arrange
    const t = boot();
    await t.call('POST', '/__mock/cards/reset', { card: null, features: { ...PAYNOW_ON, cardEnabled: false } });
    await t.call('POST', '/__mock/cart/reset', {});
    const data = { lines: [line()], paymentMethod: 'paynow' };
    // Act
    const paynow = await t.call('POST', `/api/v1/Booking/${USER}/quote-lines`, data);
    const card = await t.call('POST', `/api/v1/Booking/${USER}/quote-lines`, { lines: [line()] });
    // Assert
    expect(paynow.status).toBe(200);
    expect(paynow.body.total).toBe('12');
    expect(card.status).toBe(404);
  });

  it('still needs the multi-trip flag for several PayNow lines', async () => {
    // Arrange
    const t = boot();
    await t.call('POST', '/__mock/cards/reset', { features: PAYNOW_ON });
    const data = { lines: [line(), line({ time: '18:00:00' })], paymentMethod: 'paynow' };
    // Act
    const r = await t.call('POST', `/api/v1/Booking/${USER}/quote-lines`, data);
    // Assert
    expect(r.status).toBe(404);
  });
});
