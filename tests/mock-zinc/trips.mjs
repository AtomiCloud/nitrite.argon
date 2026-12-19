/**
 * Mock zinc routes for page group A (Trips): bookings list/count/detail,
 * queue, cancel/terminate/prioritize/revert/complete, KTMB check, the
 * termination fee, and stateful passengers CRUD. Auto-mounted BEFORE the base
 * routes by tests/mock-zinc/server.mjs (see its plugin loader).
 *
 * Fixture bookings live in-memory with deterministic ids (b0000000-…-NN) so
 * e2e tests can target them; bookings created through the purchase flow stay
 * in the base mock and are not listed here.
 */
import {
  auditScoped,
  staffSearchRefused,
  viewerIsStaff,
  bookingFor,
  emailFor,
  masksFor,
  passengerFor,
  registerPiiSource,
  SCOPE_TTL_MS,
  scopeProblem,
} from './pii.mjs';

export function makeRoutes({ json, problem, zincProblem, body, USER_ID, hooks }) {
  const OTHER_USER = 'mock-user-0002';
  const sgtToday = () => {
    const s = new Date(Date.now() + 8 * 3600_000);
    return new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
  };
  const day = offset => {
    const d = new Date(sgtToday().getTime() + offset * 86_400_000);
    return `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;
  };
  const iso = (offsetDays, h = 9, m = 0) => {
    const d = new Date(sgtToday().getTime() + offsetDays * 86_400_000 + (h - 8) * 3600_000 + m * 60_000);
    return d.toISOString();
  };
  const sortKey = b => `${b.date.split('-').reverse().join('')}${b.time}`;
  const id = n => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  const TAN = { fullName: 'TAN AH KOW', gender: 'M', passportNumber: 'K1234567A', passportExpiry: '14-08-2031' };
  const LIM = { fullName: 'LIM MEI LING', gender: 'F', passportNumber: 'E7654321B', passportExpiry: '02-01-2030' };
  const WONG = { fullName: 'WONG KAI XIN', gender: 'M', passportNumber: 'G5550123C', passportExpiry: '30-11-2032' };

  const mk = (n, over) => ({
    id: id(n),
    userId: USER_ID,
    date: day(2),
    time: '09:30:00',
    direction: 'WToJ',
    passenger: TAN,
    createdAt: iso(-1, 21, 5),
    completedAt: null,
    ticketLink: null,
    ticketNo: null,
    bookingNo: null,
    status: 'Pending',
    priority: false,
    recoveryRetries: null,
    firstRecoveringAt: null,
    paymentMethod: 'wallet',
    ...over,
  });

  const bookings = [
    mk(1, { date: day(2), time: '09:30:00', status: 'Pending' }),
    mk(2, {
      date: day(45),
      time: '18:00:00',
      direction: 'JToW',
      passenger: LIM,
      status: 'Pending',
      priority: true,
      paymentMethod: 'card',
    }),
    mk(3, {
      date: day(1),
      time: '07:30:00',
      direction: 'JToW',
      passenger: LIM,
      status: 'Buying',
      paymentMethod: 'card',
      paymentState: 'Authorized',
      paymentAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
    }),
    mk(4, {
      date: day(4),
      time: '18:00:00',
      direction: 'JToW',
      status: 'Completed',
      paymentMethod: 'card',
      completedAt: iso(-1, 22, 40),
      ticketLink: 'https://example.com/ticket/b4.pdf',
      ticketNo: 'T-9081726',
      bookingNo: 'BK-5503211',
      paymentState: 'Captured',
      paymentAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
    }),
    mk(5, {
      date: day(-5),
      time: '10:45:00',
      status: 'Completed',
      completedAt: iso(-8, 11, 0),
      paymentMethod: 'card',
      ticketLink: 'https://example.com/ticket/b5.pdf',
      ticketNo: 'T-1122334',
      bookingNo: 'BK-4410922',
      paymentState: 'Captured',
      paymentAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
    }),
    mk(6, {
      date: day(-2),
      time: '14:00:00',
      passenger: LIM,
      status: 'Cancelled',
      completedAt: iso(-3, 12, 0),
      paymentMethod: 'card',
      paymentState: 'Voided',
      paymentAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
    }),
    mk(7, {
      date: day(1),
      time: '19:15:00',
      status: 'Recovering',
      recoveryRetries: 3,
      firstRecoveringAt: iso(-1, 8, 30),
    }),
    mk(8, {
      date: day(2),
      time: '16:15:00',
      direction: 'JToW',
      status: 'RequireManualIntervention',
      paymentMethod: 'card',
      paymentState: 'CaptureFailed',
      paymentAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
    }),
    mk(9, {
      date: day(-9),
      time: '05:30:00',
      direction: 'JToW',
      passenger: LIM,
      status: 'Refunded',
      completedAt: iso(-10, 9, 0),
      paymentMethod: 'card',
      paymentState: 'Captured',
      paymentAmount: 10.8,
      refundState: 'Settled',
      refundAmount: 10.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
    }),
    mk(10, {
      date: day(-12),
      time: '12:00:00',
      status: 'Terminated',
      completedAt: iso(-13, 9, 0),
      paymentMethod: 'card',
      paymentState: 'Captured',
      paymentAmount: 10.8,
      refundState: 'Pending',
      refundAmount: 5.8,
      cardBrand: 'Visa',
      cardLast4: '4242',
    }),
    mk(11, { date: day(-3), time: '20:30:00', status: 'Duplicate', completedAt: iso(-4, 9, 0) }),
    // other users' bookings (admin view)
    mk(12, { userId: OTHER_USER, date: day(3), time: '08:30:00', passenger: WONG, status: 'Pending' }),
    mk(13, { userId: OTHER_USER, date: day(3), time: '08:30:00', passenger: WONG, status: 'Buying', priority: true }),
    // another user's booking that needs manual intervention: staff complete it with a scoped, audited access
    mk(15, {
      userId: OTHER_USER,
      date: day(1),
      time: '12:00:00',
      passenger: WONG,
      status: 'RequireManualIntervention',
    }),
    // a completed trip of that other user: staff get no ticket link for it until they reveal that user
    mk(14, {
      userId: OTHER_USER,
      date: day(4),
      time: '18:00:00',
      direction: 'JToW',
      passenger: WONG,
      status: 'Completed',
      completedAt: iso(-1, 22, 40),
      ticketLink: 'https://example.com/ticket/wong.pdf',
      ticketNo: 'T-5550123',
      bookingNo: 'BK-5550123',
    }),
  ];
  // enough older trips to need a second page (20 per page)
  for (let i = 0; i < 14; i++) {
    bookings.push(
      mk(20 + i, {
        date: day(-15 - i),
        time: i % 2 ? '08:45:00' : '10:00:00',
        direction: i % 2 ? 'JToW' : 'WToJ',
        passenger: i % 3 ? TAN : LIM,
        status: 'Completed',
        completedAt: iso(-16 - i, 10, 0),
        ticketLink: 'https://example.com/ticket/old.pdf',
        ticketNo: `T-77${i}`,
        bookingNo: `BK-88${i}`,
      }),
    );
  }

  // ---- several times for one trip (zinc plan docs/plans/multi-slot-booking.md): these fixtures are in the store (so a
  // detail page opens) but stay out of the lists until a test turns them on with POST /__mock/trips/multislot
  // { on: true }, or an admin asks for them (MultiSlot=true / PartyId=...). Ordinary bookings carry none of the fields.
  const SLOTS = ['08:30:00', '10:45:00', '12:00:00'];
  const PARTY = '9d1e5a60-0000-4000-8000-0000000000aa';
  const multi = [
    mk(40, { date: day(3), time: '08:30:00', status: 'Pending', paymentMethod: 'card', slotOptions: SLOTS }),
    mk(41, {
      date: day(4),
      time: '10:45:00',
      passenger: LIM,
      status: 'Completed',
      paymentMethod: 'card',
      completedAt: iso(-1, 22, 40),
      ticketLink: 'https://example.com/ticket/b41.pdf',
      ticketNo: 'T-4100001',
      bookingNo: 'BK-4100001',
      slotOptions: SLOTS,
    }),
    mk(42, {
      userId: OTHER_USER,
      date: day(3),
      time: '08:30:00',
      passenger: WONG,
      status: 'Pending',
      paymentMethod: 'card',
      slotOptions: SLOTS,
      acceptedTimes: SLOTS,
      partyId: PARTY,
    }),
    // a party member pinned to one time (acceptedTimes narrowed by the party): it watches that one time only
    mk(44, {
      date: day(3),
      time: '10:45:00',
      passenger: LIM,
      status: 'Pending',
      paymentMethod: 'card',
      slotOptions: SLOTS,
      acceptedTimes: ['10:45:00'],
      partyId: '9d1e5a60-0000-4000-8000-0000000000bb',
    }),
    mk(43, {
      userId: OTHER_USER,
      date: day(3),
      time: '10:45:00',
      passenger: LIM,
      status: 'RequireManualIntervention',
      paymentMethod: 'card',
      slotOptions: SLOTS,
      acceptedTimes: ['10:45:00'],
      partyId: PARTY,
      payStartedAt: iso(-1, 20, 10),
      paymentAttemptId: '5b7d1c0e-0000-4000-8000-0000000000b1',
    }),
  ];
  bookings.push(...multi);
  let multiOn = false;
  const cancels = [];
  const isMulti = b => Array.isArray(b.slotOptions);

  const users = {
    [USER_ID]: { id: USER_ID, username: 'traveller', email: 'traveller@example.com' },
    [OTHER_USER]: { id: OTHER_USER, username: 'wong-kx', email: 'wong@example.com' },
  };

  const passengers = [
    { id: '6a1f0c1e-0000-4000-8000-000000000001', userId: USER_ID, ...TAN },
    { id: '6a1f0c1e-0000-4000-8000-000000000002', userId: USER_ID, ...LIM },
    { id: '6a1f0c1e-0000-4000-8000-000000000003', userId: OTHER_USER, ...WONG },
  ];

  // PII masking (pii.mjs): staff see other users' names, passports and emails masked; the reveal reads these fixtures
  const maskBooking = bookingFor;
  const maskPassengerRow = p => passengerFor(p.userId, p);
  registerPiiSource('users', () => Object.values(users));
  registerPiiSource('bookings', () => bookings);
  registerPiiSource('passengers', () => passengers);

  const ktmbChecks = new Map();
  const mine = /b0000000-0000-4000-8000-\d{12}/;
  const find = idv => bookings.find(b => b.id === idv);
  const notFound = res => problem(res, 404, 'Not Found', 'booking not found');
  const guard = (res, b, q) => {
    // non-admin calls carry their own userId; reject someone else's booking like zinc
    const uid = q.get('userId');
    if (uid && b.userId !== uid) {
      problem(res, 403, 'Forbidden', 'not your booking');
      return false;
    }
    return true;
  };

  const filtered = q => {
    const eq = (k, f) => (q.get(k) ? b => f(b, q.get(k)) : () => true);
    const checks = [
      eq('UserId', (b, v) => b.userId === v),
      eq('Date', (b, v) => b.date === v),
      eq('Direction', (b, v) => b.direction === v),
      eq('Status', (b, v) => b.status === v),
      eq('Time', (b, v) => b.time === v),
      eq('PassengerName', (b, v) => b.passenger.fullName.toLowerCase().includes(v.toLowerCase())),
      eq('PassportNumber', (b, v) => b.passenger.passportNumber.toLowerCase().includes(v.toLowerCase())),
    ];
    // the PII fixtures (14, 15) only show when that user is asked for, so the admin list keeps its sandbox counts
    const piiOnly = new Set([id(14), id(15)]);
    const asked = q.get('MultiSlot') === 'true' || !!q.get('PartyId');
    const slotChecks = [
      b => q.get('MultiSlot') !== 'true' || isMulti(b),
      b => !q.get('PartyId') || b.partyId === q.get('PartyId'),
    ];
    return bookings.filter(
      b =>
        checks.every(c => c(b)) &&
        slotChecks.every(c => c(b)) &&
        (!piiOnly.has(b.id) || q.get('UserId') === b.userId) &&
        (!isMulti(b) || multiOn || asked),
    );
  };

  // staff searching or sorting by a masked field (anywhere but their own bookings) is refused with a 400
  const maskedSearch = q =>
    viewerIsStaff() && q.get('UserId') !== USER_ID
      ? (['PassengerName', 'PassportNumber'].find(k => q.get(k) || q.get('SortBy') === k) ?? null)
      : null;

  const sorters = {
    '': (a, b) => sortKey(b).localeCompare(sortKey(a)),
    Timing: (a, b) => a.time.localeCompare(b.time),
    PassengerName: (a, b) => a.passenger.fullName.localeCompare(b.passenger.fullName),
    PassportNumber: (a, b) => a.passenger.passportNumber.localeCompare(b.passenger.passportNumber),
    BuyTime: (a, b) => b.createdAt.localeCompare(a.createdAt),
    FulfilTime: (a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''),
  };

  const queueFor = b => {
    if (isMulti(b) && ['Pending', 'Buying', 'Recovering'].includes(b.status))
      return {
        status: b.status,
        position: 4,
        total: 9,
        priorityTotal: 2,
        normalTotal: 7,
        slots: (b.acceptedTimes ?? b.slotOptions).map((time, i) => ({
          time,
          position: [4, 1, 8][i % 3],
          total: [9, 3, 12][i % 3],
        })),
      };
    if (!['Pending', 'Buying', 'Recovering'].includes(b.status))
      return { status: b.status, position: null, total: null };
    if (b.id === id(1)) return { status: b.status, position: 4, total: 9, priorityTotal: 2, normalTotal: 7 };
    if (b.priority) return { status: b.status, position: 2, total: 9, priorityTotal: 2, normalTotal: 7 };
    if (b.status === 'Buying') return { status: b.status, position: 1, total: 3, priorityTotal: 0, normalTotal: 3 };
    return { status: b.status, position: 7, total: 9, priorityTotal: 2, normalTotal: 7 };
  };

  const U = '([^/]+)';
  return [
    ['GET', /^\/api\/v1(?:\.0)?\/__trips$/, res => json(res, 200, { ok: true, bookings: bookings.length })],
    // test hook: put back the fields a desktop-only admin action changed, so the mobile project (and the specs after
    // it) see the fixture again, e.g. { status: 'Buying' } after "Revert to Pending"
    ['GET', /^\/__mock\/trips\/cancels$/, res => json(res, 200, cancels)],
    [
      'POST',
      /^\/__mock\/trips\/multislot$/,
      async (res, _p, _q, req) => {
        multiOn = (await body(req))?.on === true;
        json(res, 200, { on: multiOn });
      },
    ],
    [
      'POST',
      new RegExp(`^/__mock/trips/booking/(${mine.source})$`),
      async (res, [bid], _q, req) => {
        const b = find(bid);
        if (!b) return notFound(res);
        Object.assign(b, await body(req));
        json(res, 200, b);
      },
    ],

    // ---- bookings: list / count / detail / queue
    [
      'GET',
      /^\/api\/v1(?:\.0)?\/Booking\/search\/count$/,
      (res, _m, q) => {
        const refused = maskedSearch(q);
        if (refused) return staffSearchRefused(res, problem, refused);
        json(res, 200, { total: filtered(q).length });
      },
    ],
    [
      'GET',
      /^\/api\/v1(?:\.0)?\/Booking$/,
      (res, _m, q) => {
        const refused = maskedSearch(q);
        if (refused) return staffSearchRefused(res, problem, refused);
        const sort = sorters[q.get('SortBy') ?? ''] ?? sorters[''];
        const limit = Number(q.get('Limit') ?? 20);
        const skip = Number(q.get('Skip') ?? 0);
        json(
          res,
          200,
          filtered(q)
            .sort(sort)
            .slice(skip, skip + limit)
            .map(maskBooking),
        );
      },
    ],
    [
      'GET',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/(${mine.source})/queue$`),
      (res, [bid], q) => {
        const b = find(bid);
        if (!b) return notFound(res);
        if (!guard(res, b, q)) return;
        json(res, 200, queueFor(b));
      },
    ],
    [
      'GET',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/(${mine.source})/priority/eligibility$`),
      (res, [bid]) => {
        if (!find(bid)) return notFound(res);
        const fee = hooks.boostFee();
        json(res, 200, { eligible: true, fee, free: fee === 0, slotCap: 4, slotsLeft: 3 });
      },
    ],
    [
      'GET',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/(${mine.source})/ktmb-check$`),
      (res, [bid]) => {
        const c = ktmbChecks.get(bid);
        return c ? json(res, 200, c) : zincProblem(res, 404, 'entity_not_found', 'Not Found', 'never checked');
      },
    ],
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/(${mine.source})/ktmb-check$`),
      (res, [bid]) => {
        const check = {
          id: crypto.randomUUID(),
          bookingId: bid,
          status: 'Pending',
          requestedAt: new Date().toISOString(),
          requestedBy: 'admin@example.com',
          checkedAt: null,
          claimedBySelf: false,
        };
        ktmbChecks.set(bid, check);
        // tin "answers" after ~3s: poll twice as Pending, then Found/unclaimed
        setTimeout(() => {
          ktmbChecks.set(bid, {
            ...check,
            status: 'Found',
            checkedAt: new Date().toISOString(),
            ktmbBookingNo: 'KB-20931',
            ktmbTicketNo: 'KT-77120',
            claimedByBookingId: null,
          });
        }, 3000);
        json(res, 200, check);
      },
    ],
    [
      'GET',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/(${mine.source})$`),
      (res, [bid], q) => {
        const b = find(bid);
        if (!b) return notFound(res);
        if (!guard(res, b, q)) return;
        const u = users[b.userId];
        json(res, 200, { principal: maskBooking(b), user: { ...u, email: emailFor(u.id, u.email) } });
      },
    ],

    // ---- scoped, audited access to ONE booking's real values for a staff task (no username needed)
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/(${mine.source})/pii/access$`),
      async (res, [bid], _q, req) => {
        if (!viewerIsStaff()) return problem(res, 403, 'Forbidden', 'admin only');
        const b = find(bid);
        if (!b) return notFound(res);
        const { purpose } = (await body(req)) ?? {};
        const gates = {
          manual_intervention: ['RequireManualIntervention', 'manual_intervention'],
          ticket_repair: ['Completed', 'ticket_repair'],
          terminate_refund: ['Terminated,Refunded', 'terminate_refund'],
        };
        if (!gates[purpose]) return problem(res, 400, 'Bad Request', 'unknown purpose');
        const [statuses, reason] = gates[purpose];
        const subjectUserId = b.userId;
        if (!statuses.split(',').includes(b.status)) {
          auditScoped({ kind: 'BookingAccess', subjectUserId, reason, outcome: 'NotApplicable', bookingId: bid });
          return scopeProblem(json, res, purpose, b.status);
        }
        auditScoped({ kind: 'BookingAccess', subjectUserId, reason, outcome: 'Success', bookingId: bid });
        const now = Date.now();
        json(res, 200, {
          bookingId: bid,
          userId: subjectUserId,
          status: b.status,
          purpose,
          passenger: {
            fullName: b.passenger.fullName,
            passportNumber: b.passenger.passportNumber,
            passportExpiry: b.passenger.passportExpiry,
          },
          ticketLink: b.ticketLink ?? null,
          revealedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + SCOPE_TTL_MS).toISOString(),
        });
      },
    ],

    // ---- Completed-ticket repair without the Tin machine: admin uploads a ticket, audited as ticket_repair
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Admin/booking/(${mine.source})/ticket-repair$`),
      async (res, [bid], _q, req) => {
        for await (const _chunk of req); // multipart: file, bookingNo?, ticketNo? (the mock only drains it)
        const b = find(bid);
        if (!b) return notFound(res);
        if (b.status !== 'Completed') {
          auditScoped({
            kind: 'TicketRepair',
            subjectUserId: b.userId,
            reason: 'ticket_repair',
            outcome: 'NotApplicable',
            bookingId: bid,
          });
          // zinc answers a repair on a non-Completed booking with 400 invalid_booking_operation
          return zincProblem(
            res,
            400,
            'invalid_booking_operation',
            'Invalid operation',
            'only a completed booking can be repaired',
          );
        }
        auditScoped({
          kind: 'TicketRepair',
          subjectUserId: b.userId,
          reason: 'ticket_repair',
          outcome: 'Success',
          bookingId: bid,
        });
        json(res, 200, maskBooking(b));
      },
    ],

    // ---- booking actions (state changes are visible on the next read)
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/cancel/(${mine.source})$`),
      (res, [bid], q) => {
        const b = find(bid);
        if (!b) return notFound(res);
        if (!guard(res, b, q)) return;
        // a pay-started several-times booking in manual intervention ends only with acceptLoss=true (zinc: 409 pay_started)
        const fencedEnd = b.status === 'RequireManualIntervention' && !!b.payStartedAt;
        if (fencedEnd) {
          cancels.push({ id: bid, acceptLoss: q.get('acceptLoss') === 'true' });
          if (q.get('acceptLoss') !== 'true')
            return zincProblem(res, 409, 'booking_conflict', 'Pay started', 'pay_started');
        } else if (b.status !== 'Pending')
          return problem(res, 409, 'Conflict', 'Only pending bookings can be cancelled');
        b.status = 'Cancelled';
        b.completedAt = new Date().toISOString();
        json(res, 200, b);
      },
    ],
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/terminate/(${mine.source})$`),
      (res, [bid], q) => {
        const b = find(bid);
        if (!b) return notFound(res);
        if (!guard(res, b, q)) return;
        if (b.status !== 'Completed') return problem(res, 409, 'Conflict', 'Only completed bookings can be terminated');
        b.status = 'Terminated';
        b.completedAt = new Date().toISOString();
        json(res, 200, b);
      },
    ],
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/(${mine.source})/prioritize$`),
      (res, [bid], q) => {
        const b = find(bid);
        if (!b) return notFound(res);
        if (!guard(res, b, q)) return;
        // zinc's boost fee guard (shared with the checkout mock)
        const changed = hooks.boostGuard(q.get('expectedPriorityFee'));
        if (changed)
          return json(res, 409, {
            type: 'https://mock.zinc/docs/mock/nitrite/zinc/api/v1/booking_price_changed',
            title: 'Price changed',
            status: 409,
            detail: `expected ${changed.expected}, actual ${changed.actual}`,
            traceId: 'mock-trace',
          });
        b.priority = true;
        json(res, 200, b);
      },
    ],
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/revert/(${mine.source})$`),
      (res, [bid]) => {
        const b = find(bid);
        if (!b) return notFound(res);
        b.status = 'Pending';
        json(res, 200, b);
      },
    ],
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Booking/complete(?:-no-collect)?/(${mine.source})$`),
      (res, [bid], q) => {
        const b = find(bid);
        if (!b) return notFound(res);
        b.status = 'Completed';
        b.completedAt = new Date().toISOString();
        b.bookingNo = q.get('bookingNo');
        b.ticketNo = q.get('ticketNo');
        b.ticketLink = 'https://example.com/ticket/manual.pdf';
        json(res, 200, b);
      },
    ],
    [
      'GET',
      /^\/api\/v1(?:\.0)?\/Fee\/Termination$/,
      res => json(res, 200, { percentage: 4, flatAmount: 2, cap: null }),
    ],

    // ---- passengers (stateful CRUD, filtered like zinc)
    [
      'GET',
      /^\/api\/v1(?:\.0)?\/Passenger$/,
      (res, _m, q) => {
        const uid = q.get('UserId');
        if (q.get('Name') && viewerIsStaff() && uid !== USER_ID)
          return staffSearchRefused(res, problem, 'passenger name');
        const name = (q.get('Name') ?? '').toLowerCase();
        json(
          res,
          200,
          passengers
            .filter(p => (!uid || p.userId === uid) && (!name || p.fullName.toLowerCase().includes(name)))
            .map(maskPassengerRow),
        );
      },
    ],
    [
      'POST',
      new RegExp(`^/api/v1(?:\\.0)?/Passenger/${U}$`),
      async (res, [userId], _q, req) => {
        const b = await body(req);
        if (passengers.some(p => p.userId === userId && p.passportNumber === b.passportNumber))
          return problem(res, 409, 'Conflict', 'A passenger with this passport number already exists');
        const p = { id: crypto.randomUUID(), userId, ...b };
        passengers.push(p);
        json(res, 200, p);
      },
    ],
    [
      'PUT',
      new RegExp(`^/api/v1(?:\\.0)?/Passenger/${U}$`),
      async (res, [pid], q, req) => {
        const p = passengers.find(x => x.id === pid);
        if (!p) return problem(res, 404, 'Not Found', 'passenger not found');
        const uid = q.get('userId');
        if (uid && p.userId !== uid) return problem(res, 403, 'Forbidden', 'not your passenger');
        Object.assign(p, await body(req));
        json(res, 200, p);
      },
    ],
    [
      'DELETE',
      new RegExp(`^/api/v1(?:\\.0)?/Passenger/${U}$`),
      (res, [pid], q) => {
        const i = passengers.findIndex(x => x.id === pid);
        if (i < 0) return problem(res, 404, 'Not Found', 'passenger not found');
        const uid = q.get('userId');
        if (uid && passengers[i].userId !== uid) return problem(res, 403, 'Forbidden', 'not your passenger');
        const [p] = passengers.splice(i, 1);
        json(res, 200, p);
      },
    ],
  ];
}
