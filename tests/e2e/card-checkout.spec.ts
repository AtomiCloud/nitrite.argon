import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { ADMIN_RUN, pickDay, pickSavedPassenger, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Card checkout for one trip (CARD-V1 6.3, card-only SnatcherSeal): card option on /bookings/purchase, inline
 * save-card when there is no Active card, "Nothing is charged now", success page without a wallet balance.
 * Mock zinc (tests/mock-zinc/cards.mjs) holds the card, the flags and the card purchases.
 * Screenshots: docs/screens/card-checkout/ (desktop + phone).
 */
type CardState = {
  features: Record<string, boolean>;
  card: { status: string; last4: string } | null;
  calls: { method: string; path: string }[];
  purchases: { id: string; paymentMethod: string }[];
};

// SnatcherSeal on the cluster: every wallet flag off, the card on
const CARD_ONLY = { walletTopUp: false, walletWithdrawal: false, walletPurchase: false };

async function reset(request: APIRequestContext, body: object = {}) {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: body });
}
const resetPurchase = (request: APIRequestContext, body: object = {}) =>
  request.post(`${ZINC_URL}/__mock/purchase/reset`, { data: body });
const purchaseLog = async (page: Page) =>
  (await (await page.request.get(`${ZINC_URL}/__mock/purchase`)).json()) as {
    replays: string[];
    priceGuards: { expected: string; actual: string }[];
  };
const state = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/cards`)).json()) as CardState;
const checkoutUrl = `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

test.beforeEach(async ({ page, request }, info) => {
  await reset(request, { features: CARD_ONLY });
  await resetPurchase(request);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
});
test.afterAll(async ({ request }) => reset(request));

async function shot(page: Page, info: TestInfo, name: string) {
  await mkdir('docs/screens/card-checkout', { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `docs/screens/card-checkout/${name}-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

async function noOverflow(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(wide).toBe(false);
}

/** the viewer's wallet: the base mock and the money mock each keep a copy */
async function setBalance(page: Page, balance: number) {
  await page.request.post(`${ZINC_URL}/__mock/purchase/reset`, { data: { balance } });
  await page.request.post(`${ZINC_URL}/__money/reset`, { data: { balance } });
}

const review = (page: Page) => page.getByTestId('review').filter({ visible: true });

test('card-only: the card is the only way to pay, nothing is charged now, no wallet copy', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(checkoutUrl);

  await expect(page.getByTestId('card-payment')).toBeVisible();
  await expect(page.getByTestId('checkout-card')).toContainText('Visa');
  await expect(page.getByTestId('checkout-card')).toContainText('4242');
  await expect(page.getByTestId('nothing-charged-now')).toHaveText('Nothing is charged now.');
  // no method toggle, no wallet card, no balance, no deposit
  await expect(page.getByTestId('pay-method')).toHaveCount(0);
  await expect(page.getByTestId('wallet-card')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/wallet|balance|deposit/i);
  await expect(page.getByRole('button', { name: 'Review & book' }).filter({ visible: true })).toBeEnabled();
  await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
  await noOverflow(page);
  await shot(page, info, 'active-card');
  expect(errors).toEqual([]);
});

test('books by card: zinc gets paymentMethod card, nothing is charged, the success page has no wallet balance', async ({
  page,
}, info) => {
  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'TAN AH KOW');
  // the boost is offered on a card checkout too (it is not opted in here)
  await expect(page.getByRole('switch', { name: /priority queue/i })).toBeVisible();
  await review(page).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('confirm-card-notice')).toContainText('Nothing is charged now');
  // the card charged is the one saved when we buy, so the dialog must not name today's card
  await expect(dialog.getByTestId('confirm-card-notice')).toContainText('card you have saved');
  await expect(dialog.getByTestId('confirm-card-notice')).not.toContainText('4242');
  await expect(dialog.getByTestId('confirm-total')).toHaveText(/10\.80/);
  await expect(dialog).not.toContainText(/pay s\$/i);
  await shot(page, info, 'confirm');
  await dialog.getByTestId('pay').click();

  await expect(page).toHaveURL(/\/bookings\/purchase\/success\?.*method=card/);
  await expect(page.getByTestId('success-message')).toContainText('Nothing is charged yet');
  await expect(page.getByTestId('success-note')).toContainText('only when we secure your ticket');
  await expect(page.getByTestId('success-balance')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/wallet|balance|deposit/i);
  await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
  await noOverflow(page);
  await shot(page, info, 'success');

  const s = await state(page);
  expect(s.purchases).toHaveLength(1);
  expect(s.purchases[0]?.paymentMethod).toBe('card');
});

test('no card on file: Book points at the card step, adding one goes to the hosted page and back, then books', async ({
  page,
}, info) => {
  await reset(page.request, { features: CARD_ONLY, card: null });
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('checkout-card-needed')).toContainText('Nothing is charged when you add it');
  await expect(page.getByTestId('nothing-charged-now')).toBeVisible();
  await shot(page, info, 'no-card');

  await pickSavedPassenger(page, 'TAN AH KOW');
  await review(page).click();
  // no Active card: no confirmation, and nothing leaves the site until the customer chooses to add a card
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('card-form')).toHaveCount(0);
  await expect(page).toHaveURL(/\/bookings\/purchase\?/);
  await page.getByTestId('checkout-add-card').click();
  await expect(page.getByTestId('card-form')).toBeVisible();
  await shot(page, info, 'inline-save-card');

  // the hosted page returns to /payment-methods, which offers to continue the booking where it was left
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-return')).toHaveAttribute('data-state', 'saved');
  await page.getByTestId('card-return-continue').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\?.*direction=WToJ/);
  await expect(page.getByTestId('checkout-card')).toContainText('4242');
  expect((await state(page)).purchases).toHaveLength(0);
  await pickSavedPassenger(page, 'TAN AH KOW');

  await review(page).click();
  await page.getByRole('dialog').getByTestId('pay').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success\?.*method=card/);

  const s = await state(page);
  const order = s.calls.map(c => `${c.method} ${c.path}`);
  expect(order.findIndex(c => c.endsWith('/Card/setup'))).toBeGreaterThanOrEqual(0);
  expect(order.some(c => /\/Card\/setup\/[^/]+\/complete$/.test(c))).toBe(true);
  expect(s.purchases).toHaveLength(1);
});

test('a declined card shows the banner and can be reactivated before booking', async ({ page }, info) => {
  await reset(page.request, {
    features: CARD_ONLY,
    card: { status: 'Invalid', last4: '0002', canReactivate: true, invalidReason: 'issuer_declined' },
  });
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('checkout-card-declined')).toContainText('declined last time');
  await shot(page, info, 'declined');
  await pickSavedPassenger(page, 'TAN AH KOW');
  await review(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'I have updated my card' }).click();
  await expect(page.getByTestId('checkout-card-declined')).toHaveCount(0);
  await review(page).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('zinc refusing the card booking is shown and nothing is queued', async ({ page }) => {
  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'TAN AH KOW');
  // the card is removed behind the page's back (another tab): zinc answers 409
  await page.request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features: CARD_ONLY, card: null } });
  await review(page).click();
  await page.getByRole('dialog').getByTestId('pay').click();
  await expect(page).not.toHaveURL(/success/);
  expect((await state(page)).purchases).toHaveLength(0);
});

test('with the wallet-purchase flag still on, buying for yourself is card only (no picker, no wallet)', async ({
  page,
}, info) => {
  await reset(page.request, {});
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('card-payment')).toBeVisible();
  await expect(page.getByTestId('pay-method')).toHaveCount(0);
  await expect(page.getByTestId('method-wallet')).toHaveCount(0);
  await expect(page.getByTestId('wallet-card')).toHaveCount(0);
  await shot(page, info, 'wallet-flag-on-card-only');
  // a card checkout may still pay a boost
  await expect(page.getByRole('switch', { name: /priority queue/i })).toBeVisible();
});

test('card feature off and wallet off: booking is switched off, the button is disabled (admin buying for self too)', async ({
  page,
}) => {
  await reset(page.request, { features: { ...CARD_ONLY, cardBookings: false } });
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('booking-off')).toBeVisible({ timeout: 15_000 });
  await expect(review(page)).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('admin buying for SOMEONE ELSE keeps the assisted wallet purchase (never their own card)', async ({ page }) => {
  test.skip(!ADMIN_RUN, 'needs AUTH_MOCK_ROLES=admin');
  await reset(page.request, { features: { ...CARD_ONLY, cardBookings: false } });
  await page.goto(checkoutUrl.replace('userId=mock-user-0001', 'userId=u-0002-aaaa-bbbb-cccc'));
  await expect(page.getByTestId('wallet-card')).toBeVisible({ timeout: 15_000 });
  await expect(review(page)).toBeEnabled({ timeout: 15_000 });
  await expect(page.getByTestId('booking-off')).toHaveCount(0);
  await expect(page.getByTestId('card-payment')).toHaveCount(0);
});

test("admin assisted purchase: gated on and paid from the CUSTOMER's wallet, completes, no admin balance on success", async ({
  page,
}) => {
  test.skip(!ADMIN_RUN, 'needs AUTH_MOCK_ROLES=admin');
  // every wallet flag stays ON (top-up too): only card bookings are off
  await reset(page.request, { features: { cardBookings: false } });
  await page.request.post(`${ZINC_URL}/__mock/admin-ops-users/reset`);
  const usable = async (id: string) =>
    ((await (await page.request.get(`${ZINC_URL}/api/v1/User/${id}`)).json()) as { wallet: { usable: number } }).wallet
      .usable;
  const adminBefore = await usable('mock-user-0001');
  // u-0002 has $0.00 usable: the gate is theirs (not the admin's), so it says short, with no Deposit (that would fund the admin)
  await page.goto(checkoutUrl.replace('userId=mock-user-0001', 'userId=u-0002-aaaa-bbbb-cccc'));
  const wallet = page.getByTestId('wallet-card');
  await expect(wallet).toContainText('$0.00', { timeout: 15_000 });
  await expect(wallet).toContainText("Customer's Balance");
  await expect(wallet).toContainText("Paid from the customer's wallet balance");
  await expect(wallet.getByRole('alert')).toBeVisible();
  await expect(wallet.getByRole('link', { name: /deposit/i })).toHaveCount(0);
  // u-0003 has $12.50 usable: enough for the $10.80 fare
  await page.goto(checkoutUrl.replace('userId=mock-user-0001', 'userId=u-0003-aaaa-bbbb-cccc'));
  await expect(wallet).toContainText('$12.50', { timeout: 15_000 });
  await expect(wallet.getByRole('alert')).toHaveCount(0);
  // staff see another user's saved passengers masked (never bookable), so the admin types the traveller in
  await page.getByLabel('Full Name').fill('ASSIST CUSTOMER');
  await page.getByLabel('Passport Number').fill('K7654321C');
  await page.getByRole('radio', { name: 'Female', exact: true }).click();
  const now = new Date();
  await pickDay(
    page,
    page.getByRole('button', { name: /Passport Expiry Date|Passport expiry date/ }),
    `15-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear() + 5}`,
  );
  await review(page).click();
  await page.getByRole('dialog').getByTestId('pay').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success\?.*userId=u-0003-aaaa-bbbb-cccc/);
  await expect(page.getByTestId('success-message')).toBeVisible();
  // the wallet is visible (flags on) but this is not the admin's booking: no balance line
  await expect(page.getByTestId('success-balance')).toHaveCount(0);
  // zinc debited the customer, not the admin
  expect(await usable('u-0003-aaaa-bbbb-cccc')).toBeCloseTo(1.7, 2);
  expect(await usable('mock-user-0001')).toBe(adminBefore);
  await page.request.post(`${ZINC_URL}/__mock/admin-ops-users/reset`);
});

/**
 * The tab regains focus: the checkout listens for that once it is interactive. Retry the focus event until the
 * page has hydrated and the refreshed server data shows (a focus before hydration has no listener to hear it).
 */
async function comeBack(page: Page, shown: () => Promise<void>) {
  await expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await shown();
  }).toPass({ timeout: 25_000 });
}

async function openConfirm(page: Page) {
  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'TAN AH KOW');
  await review(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test('double tap on Book sends one purchase', async ({ page }) => {
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').dblclick();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  expect((await state(page)).purchases).toHaveLength(1);
});

test('a lost answer offers only a safe retry with the SAME key, and the retry books once', async ({ page }) => {
  const keys: (string | undefined)[] = [];
  await page.route('**/api/zinc/**/purchase', route => {
    keys.push(route.request().headers()['idempotency-key']);
    return keys.length === 1 ? route.abort('connectionreset') : route.continue();
  });
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();

  await expect(dialog.getByTestId('purchase-unconfirmed')).toContainText('could not confirm');
  // a fresh Book is off: the only way on is "try again", which re-sends the same attempt
  await expect(dialog.getByTestId('pay')).toBeDisabled();
  await expect(dialog.getByRole('link', { name: 'Check my bookings' })).toHaveAttribute('href', /\/bookings\?/);
  await dialog.getByTestId('purchase-retry').click();

  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  expect((await state(page)).purchases).toHaveLength(1);
});

test('a purchase zinc committed whose answer was lost is replayed, never booked twice', async ({ page }) => {
  let first = true;
  await page.route('**/api/zinc/**/purchase', async route => {
    if (!first) return route.continue();
    first = false;
    // zinc gets it and books (the real call goes out), but the answer never reaches the browser
    await route.fetch();
    return route.abort('connectionreset');
  });
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();
  await expect(dialog.getByTestId('purchase-unconfirmed')).toBeVisible();
  expect((await state(page)).purchases).toHaveLength(1);

  await dialog.getByTestId('purchase-retry').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  // still ONE booking: the retry was answered from the first call
  expect((await state(page)).purchases).toHaveLength(1);
  expect((await purchaseLog(page)).replays).toHaveLength(1);
  // and the success page shows that booking
  await expect(page.getByTestId('success-message')).toBeVisible();
});

test('a definite refusal (4xx) is a normal failure and the dialog closes', async ({ page }) => {
  await page.route('**/api/zinc/**/purchase', route =>
    route.fulfill({
      status: 422,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'about:blank', title: 'Cannot book', status: 422 }),
    }),
  );
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('purchase-unconfirmed')).toHaveCount(0);
});

test('the success page claims nothing without a booking zinc confirms', async ({ page }) => {
  for (const q of ['', '&booking=00000000-0000-4000-8000-000000000000']) {
    await page.goto(`/bookings/purchase/success?method=card&date=${sgtDate(3)}&time=09:30:00&direction=WToJ${q}`);
    await expect(page.getByTestId('success-unverified')).toBeVisible();
    await expect(page.getByTestId('success-message')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Nothing is charged yet');
  }
});

test('after the card is removed behind the page, coming back refreshes it instead of keeping the old card', async ({
  page,
}) => {
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('checkout-card')).toContainText('4242');
  await reset(page.request, { features: CARD_ONLY, card: null });
  await comeBack(page, () => expect(page.getByTestId('checkout-card-needed')).toBeVisible({ timeout: 3000 }));
  await expect(page.getByTestId('checkout-card')).toHaveCount(0);
});

test('after the card flags are switched off behind the page, Review is disabled', async ({ page }) => {
  test.skip(ADMIN_RUN, 'customer view: an admin keeps the assisted wallet purchase');
  await page.goto(checkoutUrl);
  await expect(review(page)).toBeEnabled();
  await reset(page.request, { features: { ...CARD_ONLY, cardBookings: false } });
  await comeBack(page, () => expect(page.getByTestId('booking-off')).toBeVisible({ timeout: 3000 }));
  await expect(review(page)).toBeDisabled();
});

test('a card that expires before the trip cannot book it and asks for a new one', async ({ page }) => {
  await reset(page.request, { features: CARD_ONLY, card: { expMonth: 1, expYear: 2020 } });
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('checkout-card-expiring')).toContainText('expires before this trip');
  await pickSavedPassenger(page, 'TAN AH KOW');
  await review(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('checkout-add-card')).toBeVisible();
});

test('the payment method radios work with the arrow keys', async ({ page }) => {
  test.skip(
    true,
    'no second way to pay at Buy until PayNow ships (owner: never the wallet for yourself); the PayNow PR points this at Card | PayNow',
  );
  await reset(page.request, {});
  await page.goto(checkoutUrl);
  const card = page.getByTestId('method-card');
  const wallet = page.getByTestId('method-wallet');
  await expect(card).toHaveAttribute('aria-checked', 'true');
  await expect(card).toHaveAttribute('tabindex', '0');
  await expect(wallet).toHaveAttribute('tabindex', '-1');
  await card.focus();
  await page.keyboard.press('ArrowRight');
  await expect(wallet).toHaveAttribute('aria-checked', 'true');
  await expect(wallet).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(card).toHaveAttribute('aria-checked', 'true');
  await expect(card).toBeFocused();
});

test('switching to the wallet and back starts a fresh card form', async ({ page }) => {
  test.skip(
    true,
    'no second way to pay at Buy until PayNow ships (owner: never the wallet for yourself); the PayNow PR points this at Card | PayNow',
  );
  await reset(page.request, { card: null });
  await page.goto(checkoutUrl);
  await page.getByTestId('checkout-add-card').click();
  await expect(page.getByTestId('card-form')).toBeVisible();
  await page.getByTestId('method-wallet').click();
  await page.getByTestId('method-card').click();
  // the form was torn down with the method: back on the card there is no half-open form with Save enabled
  await expect(page.getByTestId('card-form')).toHaveCount(0);
  await expect(page.getByTestId('checkout-add-card')).toBeVisible();
});

test('an unresolved attempt survives a reload: the new page can only re-send it, with its key', async ({ page }) => {
  const keys: (string | undefined)[] = [];
  await page.route('**/api/zinc/**/purchase', route => {
    keys.push(route.request().headers()['idempotency-key']);
    return keys.length === 1 ? route.abort('connectionreset') : route.continue();
  });
  const first = await openConfirm(page);
  await first.getByTestId('pay').click();
  await expect(first.getByTestId('purchase-unconfirmed')).toBeVisible();

  // a reload, and the same booking again: no fresh Book, only the safe retry
  const again = await openConfirm(page);
  await expect(again.getByTestId('purchase-unconfirmed')).toBeVisible();
  await expect(again.getByTestId('pay')).toBeDisabled();
  expect((await state(page)).purchases).toHaveLength(0);

  await again.getByTestId('purchase-retry').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  expect(keys[1]).toBe(keys[0]);
  expect((await state(page)).purchases).toHaveLength(1);
});

test('a key zinc already holds for another request cannot be replayed: look, then start over', async ({ page }) => {
  let n = 0;
  await page.route('**/api/zinc/**/purchase', route => {
    n += 1;
    if (n === 1) return route.abort('connectionreset');
    if (n === 2)
      return route.fulfill({
        status: 409,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          type: 'https://mock.zinc/docs/mock/nitrite/zinc/api/v1/booking_submission_problem',
          title: 'Conflict',
          status: 409,
          detail: 'Idempotency-Key was used for a different request',
          code: 'idempotency_conflict',
        }),
      });
    return route.continue();
  });
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();
  await expect(dialog.getByTestId('purchase-unconfirmed')).toBeVisible();
  await dialog.getByTestId('purchase-retry').click();

  await expect(dialog.getByTestId('purchase-unconfirmed')).toContainText('cannot safely re-send');
  await expect(dialog.getByTestId('purchase-retry')).toHaveCount(0);
  await expect(dialog.getByTestId('pay')).toBeDisabled();

  // after looking at My bookings it is not there: a new attempt, with a new key
  await dialog.getByTestId('unconfirmed-reset').click();
  await expect(dialog.getByTestId('pay')).toBeEnabled();
  await dialog.getByTestId('pay').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  expect((await state(page)).purchases).toHaveLength(1);
});

test('a different passenger is not blocked by an unresolved attempt for another', async ({ page }) => {
  await page.route('**/api/zinc/**/purchase', route => route.abort('connectionreset'));
  const first = await openConfirm(page);
  await first.getByTestId('pay').click();
  await expect(first.getByTestId('purchase-unconfirmed')).toBeVisible();
  await page.unroute('**/api/zinc/**/purchase');

  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'LIM MEI LING');
  await review(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('purchase-unconfirmed')).toHaveCount(0);
  await expect(dialog.getByTestId('pay')).toBeEnabled();
});

test('a 200 that is not a booking is an unknown outcome, never a stuck dialog', async ({ page }) => {
  await page.route('**/api/zinc/**/purchase', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: 'not json at all' }),
  );
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();
  await expect(dialog.getByTestId('purchase-unconfirmed')).toBeVisible();
  await expect(dialog.getByTestId('pay')).toBeDisabled();
  await expect(dialog.getByTestId('purchase-retry')).toBeVisible();
});

test('once booked, Book stays off while the page navigates: no second booking from a late tap', async ({ page }) => {
  await page.route('**/bookings/purchase/success**', async route => {
    await new Promise(r => setTimeout(r, 2500));
    await route.continue();
  });
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();
  await expect(dialog.getByTestId('pay')).toBeDisabled();
  await dialog
    .getByTestId('pay')
    .click({ force: true })
    .catch(() => undefined);
  await expect(page).toHaveURL(/\/bookings\/purchase\/success/, { timeout: 15_000 });
  expect((await state(page)).purchases).toHaveLength(1);
});

test('a boost on a card checkout is booked after the card booking and carries the fee the customer approved', async ({
  page,
}) => {
  const prioritize: string[] = [];
  await page.route('**/api/zinc/**/prioritize**', route => {
    prioritize.push(route.request().url());
    return route.continue();
  });
  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'TAN AH KOW');
  await page.getByRole('switch', { name: /priority queue/i }).click();
  await review(page).click();
  const dialog = page.getByRole('dialog');
  // 10.80 + 3.00 boost
  await expect(dialog.getByTestId('confirm-total')).toHaveText(/13\.80/);
  await dialog.getByTestId('pay').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  expect(prioritize).toHaveLength(1);
  expect(new URL(prioritize[0]!).searchParams.get('expectedPriorityFee')).toBe('3');
  expect((await purchaseLog(page)).priceGuards).toHaveLength(0);
});

test('a free boost that turned paid after Review is refused by zinc: the booking stays, the customer is told', async ({
  page,
  request,
}) => {
  await resetPurchase(request, { boostFee: 0 });
  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'TAN AH KOW');
  await page.getByRole('switch', { name: /priority queue/i }).click();
  await review(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('confirm-total')).toHaveText(/10\.80/);
  // the boost became paid while the confirmation was open
  await resetPurchase(request, { boostFee: 4 });
  await dialog.getByTestId('pay').click();

  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  expect((await state(page)).purchases).toHaveLength(1);
  expect((await purchaseLog(page)).priceGuards).toEqual([{ expected: '0', actual: '4' }]);
  await expect(page.getByText('priority upgrade was not added')).toBeVisible();
});

test('a confirmation that is open when the card disappears cannot be confirmed', async ({ page }) => {
  const dialog = await openConfirm(page);
  await expect(dialog.getByTestId('pay')).toBeEnabled();
  await reset(page.request, { features: CARD_ONLY, card: null });
  await comeBack(page, () => expect(dialog.getByTestId('confirm-stale')).toBeVisible({ timeout: 3000 }));
  await expect(dialog.getByTestId('pay')).toBeDisabled();
});

test('a card saved on the hosted page and then removed behind the page does not survive a refresh', async ({
  page,
}) => {
  await reset(page.request, { features: CARD_ONLY, card: null });
  await page.goto(checkoutUrl);
  await page.getByTestId('checkout-add-card').click();
  await page.getByTestId('save-card').click();
  await page.getByTestId('card-return-continue').click();
  await expect(page.getByTestId('checkout-card')).toContainText('4242');
  // zinc no longer has it: the server says "no card" again, exactly as it did on the first load
  await reset(page.request, { features: CARD_ONLY, card: null });
  await comeBack(page, () => expect(page.getByTestId('checkout-card-needed')).toBeVisible({ timeout: 3000 }));
  await expect(page.getByTestId('checkout-card')).toHaveCount(0);
});

test('a card form requested and abandoned does not reopen when its late answer arrives', async ({ page }) => {
  test.skip(
    true,
    'no second way to pay at Buy until PayNow ships (owner: never the wallet for yourself); the PayNow PR points this at Card | PayNow',
  );
  await reset(page.request, { card: null });
  await page.route('**/api/zinc/**/Card/setup', async route => {
    await new Promise(r => setTimeout(r, 2000));
    await route.continue();
  });
  await page.goto(checkoutUrl);
  await page.getByTestId('checkout-add-card').click();
  await page.getByTestId('method-wallet').click();
  await page.waitForTimeout(3500);
  await page.getByTestId('method-card').click();
  await expect(page.getByTestId('card-form')).toHaveCount(0);
  await expect(page.getByTestId('checkout-add-card')).toBeVisible();
});

test('the success page follows the real booking: a wallet booking gets no card copy, a cancelled one is not "booked"', async ({
  page,
}) => {
  const base = `/bookings/purchase/success?method=card&date=${sgtDate(3)}&time=09:30:00&direction=WToJ&userId=mock-user-0001`;
  // fixture booking 7 (Recovering, a wallet booking no spec mutates): the link claiming "card" does
  // not make it one
  await page.goto(`${base}&booking=b0000000-0000-4000-8000-000000000007`);
  await expect(page.getByTestId('success-message')).not.toContainText('Nothing is charged yet');
  // fixture booking 6 is Cancelled
  await page.goto(`${base}&booking=b0000000-0000-4000-8000-000000000006`);
  await expect(page.getByTestId('success-unverified')).toContainText('no longer active');
  await expect(page.getByTestId('success-message')).toHaveCount(0);
});

test('toggling the boost after a lost answer does not mint a new attempt: still the same unresolved booking', async ({
  page,
}) => {
  const keys: (string | undefined)[] = [];
  await page.route('**/api/zinc/**/purchase', route => {
    keys.push(route.request().headers()['idempotency-key']);
    return keys.length === 1 ? route.abort('connectionreset') : route.continue();
  });
  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'TAN AH KOW');
  await page.getByRole('switch', { name: /priority queue/i }).click();
  await review(page).click();
  await page.getByRole('dialog').getByTestId('pay').click();
  await expect(page.getByRole('dialog').getByTestId('purchase-unconfirmed')).toBeVisible();

  // a reload, with the boost off this time: it is the same booking, so Book is still off and only the retry shows
  await page.goto(checkoutUrl);
  await pickSavedPassenger(page, 'TAN AH KOW');
  await review(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('purchase-unconfirmed')).toBeVisible();
  await expect(dialog.getByTestId('pay')).toBeDisabled();
  await dialog.getByTestId('purchase-retry').click();
  await expect(page).toHaveURL(/\/bookings\/purchase\/success/);
  expect(keys[1]).toBe(keys[0]);
  expect((await state(page)).purchases).toHaveLength(1);
});

test('zinc refusing a second booking of the same passenger (already_booked) is a plain failure, nothing is locked', async ({
  page,
}) => {
  await page.route('**/api/zinc/**/purchase', route =>
    route.fulfill({
      status: 409,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        type: 'https://mock.zinc/docs/mock/nitrite/zinc/api/v1/booking_submission_problem',
        title: 'Conflict',
        status: 409,
        detail: 'This passenger already has a booking on that train',
        code: 'already_booked',
      }),
    }),
  );
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();
  await expect(page.getByText('already has a booking on this train')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.unroute('**/api/zinc/**/purchase');

  // no marker was left: the same booking can be tried again straight away
  const again = await openConfirm(page);
  await expect(again.getByTestId('purchase-unconfirmed')).toHaveCount(0);
  await expect(again.getByTestId('pay')).toBeEnabled();
});

test.describe('checkout polish (Mobbin): radio chips, price sheet, inline change, valid marks', () => {
  test('Card and Wallet are radio chips with a detail line saying what each one is', async ({ page }) => {
    test.skip(
      true,
      'no second way to pay at Buy until PayNow ships (owner: never the wallet for yourself); the PayNow PR points this at Card | PayNow',
    );
    // arrange
    await reset(page.request, {});
    // act
    await page.goto(checkoutUrl);
    const card = page.getByTestId('method-card');
    const wallet = page.getByTestId('method-wallet');
    // assert: detail lines, a radio dot on the chosen one only, and a thumb-sized chip
    await expect(page.getByTestId('method-card-detail')).toContainText('Visa');
    await expect(page.getByTestId('method-card-detail')).toContainText('4242');
    await expect(page.getByTestId('method-wallet-detail')).toHaveText('$48.50 balance');
    await expect(card.getByTestId('method-card-radio').locator('span')).toHaveCount(1);
    await expect(wallet.getByTestId('method-wallet-radio').locator('span')).toHaveCount(0);
    for (const chip of [card, wallet]) expect((await chip.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await wallet.click();
    await expect(wallet.getByTestId('method-wallet-radio').locator('span')).toHaveCount(1);
    await expect(card.getByTestId('method-card-radio').locator('span')).toHaveCount(0);
  });

  test('card row: brand mark, masked number, expiry and an inline Change button', async ({ page }, info) => {
    await page.goto(checkoutUrl);
    const row = page.getByTestId('checkout-card');
    await expect(row.locator('[data-brand=visa]')).toBeVisible();
    await expect(row).toContainText('Expires 12/31');
    const change = row.getByTestId('checkout-add-card');
    await expect(change).toContainText('Change');
    // one accessible name (the translated "Change card"), not "Change Change card"
    await expect(change).toHaveAccessibleName('Change card');
    // a thumb target on phones, compact on desktop
    const height = (await change.boundingBox())?.height ?? 0;
    if (info.project.name === 'mobile') expect(height).toBeGreaterThanOrEqual(44);
    else expect(height).toBeGreaterThanOrEqual(36);
  });

  test('a valid name and passport number get a green check inside the field', async ({ page }) => {
    await page.goto(checkoutUrl);
    await expect(page.getByTestId('field-valid')).toHaveCount(0);
    await page.getByLabel('Full Name').fill('TAN AH KOW');
    await page.getByLabel('Passport Number').fill('K1234567A');
    await expect(page.getByTestId('field-valid')).toHaveCount(2);
    await page.getByLabel('Full Name').fill('12 34');
    await expect(page.getByTestId('field-valid')).toHaveCount(1);
  });

  test('a field error uses the shared red line with its alert icon and is wired to the field', async ({ page }) => {
    await page.goto(checkoutUrl);
    const name = page.getByLabel('Full Name');
    await name.fill('12 34');
    const error = page.locator('[data-slot=field-error]').first();
    await expect(error).toBeVisible();
    await expect(error.locator('svg')).toHaveCount(1);
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    const describedBy = await name.getAttribute('aria-describedby');
    expect(describedBy).toBe(await error.getAttribute('id'));
  });

  test('the name field asks the keyboard for the right thing', async ({ page }) => {
    await page.goto(checkoutUrl);
    await expect(page.getByLabel('Full Name')).toHaveAttribute('enterkeyhint', 'next');
    await expect(page.getByLabel('Full Name')).toHaveAttribute('autocapitalize', 'characters');
    await expect(page.getByLabel('Passport Number')).toHaveAttribute('autocorrect', 'off');
  });

  test('phone: the sticky total opens the price summary as a sheet, then closes', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'phone only');
    await page.goto(checkoutUrl);
    const trigger = page.getByTestId('price-summary-trigger');
    expect((await trigger.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByTestId('sticky-total')).toHaveText('$10.80');
    await trigger.click();
    const sheet = page.getByTestId('price-summary-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText('Booking Cost');
    await expect(sheet.getByTestId('price-final')).toHaveText('$10.80');
    await expect(sheet.getByTestId('you-save')).toContainText('$1.20');
    // the same maths as the page: the card on the page shows the same total
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toHaveCount(0);
  });

  test('phone: the price sheet takes keyboard focus, traps it, and gives it back on Escape', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'phone only');
    // arrange
    await page.goto(checkoutUrl);
    const trigger = page.getByTestId('price-summary-trigger');
    const sheet = page.getByTestId('price-summary-sheet');
    const inSheet = () => page.evaluate(() => !!document.activeElement?.closest('[data-testid=price-summary-sheet]'));
    // act: open from the keyboard
    // retry the whole step: Enter does nothing until React has hydrated
    await expect(async () => {
      await trigger.focus();
      await page.keyboard.press('Enter');
      await expect(sheet).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    // assert: focus moved into the sheet at once, and Tab / Shift+Tab never leave it
    await expect.poll(inSheet).toBe(true);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      expect(await inSheet()).toBe(true);
    }
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await inSheet()).toBe(true);
    }
    // Escape closes it and the trigger gets focus back
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('phone, Malay: the price disclosure and the Review & book button never overlap', async ({
    page,
    baseURL,
  }, info) => {
    test.skip(info.project.name !== 'mobile', 'phone only');
    // arrange: Malay has the longest labels; 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.context().addCookies([{ name: 'locale', value: 'ms', url: baseURL! }]);
    await page.goto(checkoutUrl);
    // act
    await expect(page.getByTestId('see-details')).toBeVisible();
    await expect(review(page)).toBeVisible();
    const disclosure = await page.getByTestId('see-details').boundingBox();
    const total = await page.getByTestId('sticky-total').boundingBox();
    const cta = await review(page).boundingBox();
    // assert: the visible disclosure and the CTA have disjoint bounds (the page still fits, which is not enough)
    expect(disclosure && cta).toBeTruthy();
    expect(disclosure!.x + disclosure!.width).toBeLessThanOrEqual(cta!.x);
    expect(total!.x + total!.width).toBeLessThanOrEqual(cta!.x);
    await noOverflow(page);
  });

  test('phone: a long brand and a short wallet never clip the digits or the amount in the radio chips', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'mobile', 'phone only');
    test.skip(
      true,
      'no second way to pay at Buy until PayNow ships (owner: never the wallet for yourself); the PayNow PR points this at Card | PayNow',
    );
    // arrange: American Express is the longest brand; an $8.50 wallet is short of the $10.80 total
    await reset(page.request, { card: { brand: 'american_express', last4: '1005' } });
    await setBalance(page, 8.5);
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(checkoutUrl);
      // act
      const fits = async (testId: string) =>
        page.getByTestId(testId).evaluate(chip => {
          const box = chip.getBoundingClientRect();
          // every text node of the detail line must sit inside the chip, and nothing may be cut by overflow
          const detail = chip.querySelector('[data-testid$=-detail]') as HTMLElement;
          const spans = Array.from(detail.querySelectorAll('span'));
          return {
            inside: [detail, ...spans].every(el => {
              const r = el.getBoundingClientRect();
              return r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
            }),
            uncut: detail.scrollWidth <= detail.clientWidth + 1,
          };
        });
      // assert
      await expect(page.getByTestId('method-card-detail')).toContainText('1005');
      expect(await fits('method-card')).toEqual({ inside: true, uncut: true });
      await expect(page.getByTestId('method-wallet-detail')).toHaveText('Short by $2.30');
      expect(await fits('method-wallet')).toEqual({ inside: true, uncut: true });
    } finally {
      await setBalance(page, 48.5);
    }
  });

  test('"You save" leads with a tag and a bold amount', async ({ page }) => {
    await page.goto(checkoutUrl);
    const save = page.getByTestId('you-save').filter({ visible: true });
    await expect(save).toContainText('You save $1.20');
    await expect(save.locator('b')).toHaveText('$1.20');
  });
});
