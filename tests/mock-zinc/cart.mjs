/**
 * Cart mock zinc routes (several trips, ONE payment), auto-mounted by server.mjs: POST Booking/{user}/quote-lines
 * and POST Booking/{user}/submit-lines, with zinc's rules from Domain/Booking/SubmitService.cs: the multi-trip flag
 * (GET Payment/features `multiTripSubmit`, set through `POST /__mock/cards/reset {features}`), an Active card, line
 * problems by stable code, `price_changed`, and the Idempotency-Key replay / `idempotency_conflict`.
 *
 * Test hooks:
 *  - GET  /__mock/cart        what the cart did: { submissions, replays, quotes, requests }
 * Several times for one trip (zinc plan docs/plans/multi-slot-booking.md 4.1): a line may carry `alternativeTimes` and
 * `together`. Gated by Payment/features `multiSlot` / `partyTogether` / `maxSlotsPerLine`; the problems are zinc's codes
 * (multi_slot_unavailable, party_unavailable, slots_price_differs, party_mismatch, payment_method_unavailable,
 * priority_unavailable, duplicate_line, already_booked). A submitted several-times booking carries `slotOptions`, and a
 * party shares a `partyId`.
 *
 *  - POST /__mock/cart/reset  { bump?: n, loseAnswer?: bool, maxLines?: n }  back to the defaults
 *      bump: add n to every ticket price (moves the price under an open confirmation)
 *      loseAnswer: the NEXT submit books, then answers 503 (the answer is lost; a re-send with the same key replays)
 */
const canonical = n => String(Math.round(n * 100) / 100);

export function makeRoutes({ json, problem, zincProblem, body, hooks, price, bookings, TIMINGS }) {
  let bump = 0;
  let loseAnswer = false;
  let maxLines = 10;
  let quotes = 0;
  const submissions = [];
  const replays = [];
  const requests = [];
  // the stored submit-lines answers: per user + key, the body they were made for
  const keyed = new Map();
  // only the bookings a submit-lines call made count as "already booked" here, so other specs' purchases (the same
  // passengers and trains) cannot change what the cart specs see
  const made = new Set();

  const reset = (b = {}) => {
    // the bookings an earlier test made through submit-lines are forgotten (a passenger is not "already booked" by them)
    for (const s of submissions)
      for (const id of s.bookingIds) {
        made.delete(id);
        const at = bookings.findIndex(x => x.id === id);
        if (at >= 0) bookings.splice(at, 1);
      }
    bump = typeof b.bump === 'number' ? b.bump : 0;
    loseAnswer = b.loseAnswer === true;
    maxLines = typeof b.maxLines === 'number' ? b.maxLines : 10;
    quotes = 0;
    submissions.length = 0;
    replays.length = 0;
    requests.length = 0;
    keyed.clear();
  };

  // zinc's real envelope: the BookingSubmissionProblem is serialised under `data` ({ detail, code, lines }), and the
  // ProblemDetails type/title/status/detail stay at the top
  const submissionProblem = (res, status, code, detail, lines) =>
    zincProblem(res, status, 'booking_submission_problem', 'Separate bookings could not be submitted', detail, {
      detail,
      code,
      lines: lines ?? [],
    });

  // the multi-trip gate (BookingController.MultiTripGate): the flag and the card gates
  const gate = res => {
    const features = hooks.features?.() ?? {};
    if (!features.multiTripSubmit) {
      problem(res, 404, 'Feature disabled', 'booking.multiTripSubmit');
      return false;
    }
    const e = hooks.card();
    if (!e.ok && e.status === 404) {
      problem(res, 404, e.title, e.detail);
      return false;
    }
    return true;
  };

  // every time a request or a stored booking asked for (its own first)
  const timesOf = l => [l.time, ...(l.alternativeTimes ?? l.slotOptions?.slice(1) ?? [])];
  const overlap = (a, b) =>
    a.date === b.date && a.direction === b.direction && timesOf(a).some(t => timesOf(b).includes(t));
  const multi = l => (l.alternativeTimes?.length ?? 0) > 0;
  const setKey = l => [l.date, l.direction, ...[...timesOf(l)].sort()].join('|');

  function evaluate(userId, lines) {
    const out = lines.map((l, i) => {
      const problems = [];
      const timings = TIMINGS[l.direction] ?? [];
      if (!timings.includes(l.time)) problems.push('not_running');
      // the mock timetable never runs the 22:30 JToW departure (Schedule mock: jToWExcluded)
      if (l.direction === 'JToW' && l.time === '22:30:00') problems.push('not_running');
      if (lines.filter(x => overlap(x, l) && x.passenger.passportNumber === l.passenger.passportNumber).length > 1)
        problems.push('duplicate_line');
      // ---- several times for one trip
      const features = hooks.features?.() ?? {};
      if (multi(l)) {
        if (!features.multiSlot) problems.push('multi_slot_unavailable');
        else {
          if (timesOf(l).length > (features.maxSlotsPerLine ?? 3)) problems.push('multi_slot_unavailable');
          if (new Set(timesOf(l)).size !== timesOf(l).length) problems.push('duplicate_line');
          for (const t of l.alternativeTimes) {
            if (!(TIMINGS[l.direction] ?? []).includes(t)) problems.push('not_running');
            else if (price(l.date, l.direction, t).final !== price(l.date, l.direction, l.time).final)
              problems.push('slots_price_differs');
          }
          if (l.priority) problems.push('priority_unavailable');
        }
      }
      if (l.together === true) {
        if (!features.partyTogether) problems.push('party_unavailable');
        else if (lines.some(x => x.together === true && setKey(x) !== setKey(l))) problems.push('party_mismatch');
      }
      if (
        bookings.some(
          b =>
            made.has(b.id) &&
            b.userId === userId &&
            ['Pending', 'Buying', 'Completed'].includes(b.status) &&
            overlap(b, l) &&
            b.passenger?.passportNumber === l.passenger.passportNumber,
        )
      )
        problems.push('already_booked');
      const ticket = Math.round((price(l.date, l.direction, l.time).final + bump) * 100) / 100;
      let fee = 0;
      if (l.priority) fee = hooks.boostFee();
      return {
        index: i,
        price: { baseCost: ticket, lines: [], final: ticket },
        priorityFee: fee,
        cost: canonical(ticket + fee),
        problems,
      };
    });
    const total = out.reduce((a, l) => a + l.price.final + l.priorityFee, 0);
    return { lines: out, total: canonical(total), message: `${lines.length} separate bookings` };
  }

  const countOk = (res, lines) => {
    if (!Array.isArray(lines) || lines.length < 1 || lines.length > Math.min(10, maxLines)) {
      submissionProblem(res, 400, 'too_many_lines', 'Submit between 1 and 10 separate bookings');
      return false;
    }
    return true;
  };

  return [
    ['GET', /^\/__mock\/cart$/, res => json(res, 200, { submissions, replays, quotes, requests, bump, maxLines })],
    [
      'POST',
      /^\/__mock\/cart\/reset$/,
      async (res, _p, _q, req) => {
        reset((await body(req)) ?? {});
        json(res, 200, { ok: true });
      },
    ],
    [
      'POST',
      /^\/api\/v1\/Booking\/([^/]+)\/quote-lines$/,
      async (res, [userId], _q, req) => {
        if (!gate(res)) return;
        const b = await body(req);
        if (!countOk(res, b?.lines)) return;
        quotes += 1;
        json(res, 200, evaluate(userId, b.lines));
      },
    ],
    [
      'POST',
      /^\/api\/v1\/Booking\/([^/]+)\/submit-lines$/,
      async (res, [userId], _q, req) => {
        if (!gate(res)) return;
        const b = await body(req);
        const key = req.headers['idempotency-key'] ?? '';
        requests.push({
          key,
          lines: b?.lines?.length ?? 0,
          expectedTotal: b?.expectedTotal,
          // who the body is for (so a test can tell A's request from B's)
          names: (b?.lines ?? []).map(l => l.passenger?.fullName),
          // what each line asked for, to check the several-times fields (absent on an ordinary line)
          shape: (b?.lines ?? []).map(l => ({
            time: l.time,
            alternativeTimes: l.alternativeTimes,
            together: l.together,
            priority: l.priority,
          })),
        });
        if (key.length < 1 || key.length > 128)
          return submissionProblem(
            res,
            400,
            'invalid_idempotency_key',
            'Supply an Idempotency-Key of 1 to 128 characters',
          );
        const hash = JSON.stringify(b);
        const stored = keyed.get(`${userId}:${key}`);
        if (stored) {
          if (stored.hash !== hash)
            return submissionProblem(
              res,
              409,
              'idempotency_conflict',
              'Idempotency-Key was used for a different request',
            );
          replays.push(stored.response.submissionId);
          return json(res, 200, stored.response);
        }
        if (!countOk(res, b?.lines)) return;
        if (b.lines.some(l => typeof l.expectedCost !== 'string') || typeof b.expectedTotal !== 'string')
          return submissionProblem(
            res,
            400,
            'invalid_quote',
            'Confirm the cost of each separate booking and the total',
          );
        const card = hooks.card();
        if (!card.ok)
          return submissionProblem(
            res,
            422,
            'card_required',
            'Save an active card before submitting separate bookings',
          );
        const quote = evaluate(userId, b.lines);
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
        // a party: the passengers of one submit with together:true on the same date, direction and times
        const parties = new Map();
        const ids = b.lines.map(l => {
          let partyId;
          if (l.together === true) {
            if (!parties.has(setKey(l))) parties.set(setKey(l), crypto.randomUUID());
            partyId = parties.get(setKey(l));
          }
          const booking = {
            ...(multi(l) ? { slotOptions: timesOf(l) } : {}),
            ...(partyId ? { partyId } : {}),
            id: crypto.randomUUID(),
            userId,
            status: 'Pending',
            paymentMethod: 'card',
            date: l.date,
            time: l.time,
            direction: l.direction,
            passenger: l.passenger,
            priority: l.priority === true,
          };
          bookings.push(booking);
          made.add(booking.id);
          hooks.purchased(booking);
          return booking.id;
        });
        const response = {
          submissionId: crypto.randomUUID(),
          bookingIds: ids,
          lineCount: ids.length,
          total: quote.total,
          message: quote.message,
        };
        keyed.set(`${userId}:${key}`, { hash, response });
        submissions.push({ ...response, key });
        if (loseAnswer) {
          loseAnswer = false;
          return zincProblem(res, 503, 'refund_gateway_unavailable', 'Unavailable', 'the answer was lost');
        }
        json(res, 200, response);
      },
    ],
  ];
}
