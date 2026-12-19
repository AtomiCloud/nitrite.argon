/**
 * Card-on-file mock zinc routes (CARD-V1 section 2.3), auto-mounted by server.mjs: GET Payment/features,
 * the Card endpoints, and a tiny stand-in for the fake Airwallex (`POST /_fake/cards`, same shape as
 * zinc scripts/fake-airwallex) so argon's AIRWALLEX_ENV=fake page can be tested without that repo.
 *
 * Test hooks:
 *  - GET  /__mock/cards         what the page did (features, card, calls)
 *  - POST /__mock/cards/reset   { features?: {...}, card?: {...} | null, pollsBeforeActive?: n, verifyBeforeActive?: n } back to the defaults
 *  - POST /__mock/cards/decline simulate zinc's decline: the current card becomes Invalid
 *
 * Card save is the HOSTED-page flow (zinc PR 33): POST Card/setup returns an amount-0 intent; the fake "hosted page"
 * (`POST /_fake/cards { customerId, intentId, last4, brand }`) confirms that intent; POST Card/setup/{id}/complete takes
 * no body and activates the card only once the setup's own intent was confirmed (else 409 consent_not_verified).
 * `reset({ refuse: { status, code } })` makes complete refuse (e.g. 400 consent_not_verified = 3DS failed).
 * Slow / failing answers (for the full-screen loading state): `reset({ setupDelayMs, completeDelayMs, setupFail })` holds
 * `POST Card/setup` / `.../complete` for that long, and `setupFail: { status }` makes `POST Card/setup` fail.
 * `setupLimit: { retryAfter }` makes `POST Card/setup` answer zinc's 429 setup_limit (retryAfter = ISO time it frees up).
 */
const sleep = ms => new Promise(r => setTimeout(r, ms));

const DEFAULT_FEATURES = {
  cardEnabled: true,
  walletTopUp: true,
  walletWithdrawal: true,
  walletPurchase: true,
  cardBookings: true,
  // off until a spec turns PayNow on (POST /__mock/cards/reset {features}), so the other specs keep their pickers
  payNowEnabled: false,
  payNowBookings: false,
};

const activeCard = (over = {}) => ({
  id: 'card-0001',
  status: 'Active',
  brand: 'visa',
  last4: '4242',
  expMonth: 12,
  expYear: 2031,
  invalidReason: null,
  canReactivate: true,
  ...over,
});

/** The reactivation token the mock "emails" (cards/updated?t=...). */
export const EMAIL_TOKEN = 'mock-email-token';

export function makeRoutes({ json, problem, body, hooks }) {
  let features = { ...DEFAULT_FEATURES };
  let card = activeCard();
  let setups = new Map();
  let consents = new Map();
  let intentConsents = new Map();
  let refuse = null;
  let calls = [];
  let purchases = [];
  let n = 0;
  let pollsBeforeActive = 0;
  let pollsLeft = 0;
  let verifyLeft = 0;
  let verifyBeforeActive = 0;
  let setupDelayMs = 0;
  let completeDelayMs = 0;
  let setupFail = null;
  let setupLimit = null;

  const reset = (b = {}) => {
    features = { ...DEFAULT_FEATURES, ...(b.features ?? {}) };
    card = b.card === undefined ? activeCard() : b.card === null ? null : activeCard(b.card);
    setups = new Map();
    consents = new Map();
    intentConsents = new Map();
    refuse = b.refuse ?? null;
    calls = [];
    purchases = [];
    pollsBeforeActive = b.pollsBeforeActive ?? 0;
    verifyBeforeActive = b.verifyBeforeActive ?? 0;
    pollsLeft = 0;
    verifyLeft = 0;
    setupDelayMs = b.setupDelayMs ?? 0;
    completeDelayMs = b.completeDelayMs ?? 0;
    setupFail = b.setupFail ?? null;
    setupLimit = b.setupLimit ?? null;
  };
  // zinc's real card refusal: Problem card_problem v1, data { detail, kind, code }, status from the kind
  const cardProblem = (res, status, kind, code, detail) =>
    json(res, status, {
      type: `https://mock.zinc/docs/lapras/nitrite/zinc/api/v1/card_problem`,
      title: 'Card Problem',
      status,
      detail,
      traceId: 'mock-trace',
      data: { detail, kind, code },
    });
  // zinc's rule for a card purchase: both card flags on, and an Active saved card
  if (hooks) {
    hooks.card = () => {
      if (!features.cardEnabled || !features.cardBookings)
        return { ok: false, status: 404, title: 'Feature disabled', detail: 'cardBookings' };
      if (!card || card.status !== 'Active')
        return { ok: false, status: 409, title: 'No active card', detail: 'Add a card before booking by card' };
      return { ok: true };
    };
    // the cart mock reads the same flags the features route serves
    hooks.features = () => features;
    hooks.purchased = booking => {
      if (booking.paymentMethod === 'card')
        purchases.push({ id: booking.id, paymentMethod: 'card', date: booking.date });
    };
  }
  const off = res => problem(res, 404, 'Feature disabled', 'card');
  const log = (req, extra = {}) => calls.push({ method: req.method, path: req.url, ...extra });

  return [
    ['GET', /^\/__mock\/cards$/, res => json(res, 200, { features, card, calls, purchases })],
    [
      'POST',
      /^\/__mock\/cards\/reset$/,
      async (res, _p, _q, req) => {
        reset((await body(req)) ?? {});
        return json(res, 200, { features, card });
      },
    ],
    [
      'POST',
      /^\/__mock\/cards\/decline$/,
      res => {
        if (card)
          card = { ...card, status: 'Invalid', invalidReason: 'The issuer declined the card (issuer_declined).' };
        return json(res, 200, { card });
      },
    ],
    ['GET', /^\/api\/v1\/Payment\/features$/, res => json(res, 200, features)],

    [
      'GET',
      /^\/api\/v1\/Card$/,
      (res, _p, _q, req) => {
        log(req);
        if (!features.cardEnabled) return off(res);
        if (!card) return problem(res, 404, 'No saved card', 'No saved card');
        if (card.status === 'Pending' && pollsLeft > 0) {
          pollsLeft -= 1;
          if (pollsLeft === 0) card = { ...card, status: 'Active' };
        }
        return json(res, 200, card);
      },
    ],
    [
      'POST',
      /^\/api\/v1\/Card\/setup$/,
      async (res, _p, _q, req) => {
        log(req);
        if (!features.cardEnabled) return off(res);
        if (setupDelayMs > 0) await sleep(setupDelayMs);
        if (setupFail)
          return problem(res, setupFail.status ?? 500, 'Setup failed', 'The card page could not be opened');
        // zinc's daily card-try limit: 429 card_problem setup_limit with the time a new setup is allowed again
        if (setupLimit)
          return json(res, 429, {
            type: `https://mock.zinc/docs/lapras/nitrite/zinc/api/v1/card_problem`,
            title: 'Card Problem',
            status: 429,
            detail: 'At most 5 card setups per day',
            traceId: 'mock-trace',
            data: {
              detail: 'At most 5 card setups per day',
              kind: 'TooManyRequests',
              code: 'setup_limit',
              ...(setupLimit.retryAfter ? { retryAfter: setupLimit.retryAfter } : {}),
            },
          });
        n += 1;
        const setup = {
          setupId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
          customerId: 'cus_mock_0001',
          intentId: `int_mock_${n}`,
          clientSecret: `cs_mock_${n}`,
          currency: 'SGD',
          countryCode: 'SG',
          setupRef: `setup-ref-${n}`,
        };
        setups.set(setup.setupId, setup);
        return json(res, 200, setup);
      },
    ],
    [
      'POST',
      /^\/api\/v1\/Card\/setup\/([^/]+)\/complete$/,
      async (res, [id], _q, req) => {
        const b = await body(req);
        log(req, { body: b });
        if (!features.cardEnabled) return off(res);
        if (completeDelayMs > 0) await sleep(completeDelayMs);
        const setup = setups.get(id);
        if (!setup) return cardProblem(res, 404, 'NotFound', 'setup_not_found', 'Setup not found');
        // completing twice is safe: the second call just returns the card
        if (setup.done) return json(res, 200, card ?? setup.done);
        if (refuse)
          return cardProblem(res, refuse.status, refuse.kind ?? 'Refused', refuse.code, 'The card could not be saved');
        // the customer has not finished on the hosted page (or 3DS): 409 consent_not_verified, the setup stays pending
        const consent = intentConsents.get(setup.intentId);
        if (!consent || verifyLeft < verifyBeforeActive) {
          if (consent) verifyLeft += 1;
          return cardProblem(res, 409, 'Conflict', 'consent_not_verified', 'The card is not verified yet');
        }
        const c = consent.payment_method.card;
        const pending = pollsBeforeActive > 0;
        pollsLeft = pollsBeforeActive;
        card = activeCard({
          id: `card-${n}`,
          status: pending ? 'Pending' : 'Active',
          brand: c.brand,
          last4: c.last4,
          expMonth: Number(c.expiry_month),
          expYear: Number(c.expiry_year),
          canReactivate: true,
        });
        setup.done = card;
        return json(res, 200, card);
      },
    ],
    [
      'DELETE',
      /^\/api\/v1\/Card$/,
      (res, _p, _q, req) => {
        log(req);
        if (!features.cardEnabled) return off(res);
        if (!card) return problem(res, 404, 'No saved card', 'No saved card');
        card = null;
        return json(res, 200, {});
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Card\/reactivate\/preview$/,
      (res, _p, _q, req) => {
        log(req);
        if (!features.cardEnabled) return off(res);
        const token = new URL(req.url, 'http://x').searchParams.get('token');
        if (token !== EMAIL_TOKEN) return problem(res, 409, 'Token invalid', 'This link is not valid any more');
        // read-only: a GET never changes the card
        return json(res, 200, { brand: 'visa', last4: card?.last4 ?? '4242', expMonth: 12, expYear: 2030 });
      },
    ],
    [
      'POST',
      /^\/api\/v1\/Card\/reactivate$/,
      async (res, _p, _q, req) => {
        const b = await body(req);
        log(req, { body: b });
        if (!features.cardEnabled) return off(res);
        if (b?.token !== undefined) {
          if (b.token !== EMAIL_TOKEN) return problem(res, 409, 'Token invalid', 'This link is not valid any more');
        }
        if (!card || card.status !== 'Invalid')
          return problem(res, 409, 'Card is not declined', 'Nothing to reactivate');
        if (!card.canReactivate) return problem(res, 409, 'Already used', 'Please add a new card');
        card = { ...card, status: 'Active', invalidReason: null, canReactivate: false };
        return json(res, 200, card);
      },
    ],

    // the fake Airwallex "hosted page": confirming the setup's intent creates a VERIFIED consent for the customer
    [
      'POST',
      /^\/_fake\/cards$/,
      async (res, _p, _q, req) => {
        const b = await body(req);
        if (b?.customerId !== 'cus_mock_0001') return problem(res, 404, 'customer not found', String(b?.customerId));
        const last4 = String(b.last4 ?? '4242');
        n += 1;
        const consent = {
          id: `cst_mock_${n}`,
          customer_id: b.customerId,
          status: 'VERIFIED',
          metadata: {},
          payment_method: {
            id: `mtd_mock_${n}`,
            type: 'card',
            card: {
              brand: b.brand ?? 'visa',
              last4,
              expiry_month: '12',
              expiry_year: String(new Date().getUTCFullYear() + 3),
            },
          },
        };
        consents.set(consent.id, consent);
        if (b.intentId) intentConsents.set(b.intentId, consent);
        return json(res, 201, consent);
      },
    ],
  ];
}
