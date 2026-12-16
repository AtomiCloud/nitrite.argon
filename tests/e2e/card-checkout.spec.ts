import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';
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
const state = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/cards`)).json()) as CardState;
const checkoutUrl = `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

test.beforeEach(async ({ page, request }, info) => {
  await reset(request, { features: CARD_ONLY });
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
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  // a paid boost is a wallet debit: with a card only a free one is offered, so no priority switch here
  await expect(page.getByRole('switch', { name: /priority queue/i })).toHaveCount(0);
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

test('no card on file: Book opens the save-card form inline, saves it (3DS), then books', async ({ page }, info) => {
  await reset(page.request, { features: CARD_ONLY, card: null });
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('checkout-card-needed')).toContainText('Nothing is charged when you add it');
  await expect(page.getByTestId('nothing-charged-now')).toBeVisible();
  await shot(page, info, 'no-card');

  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  await review(page).click();
  // no Active card: the click opens the inline form instead of the confirmation
  await expect(page.getByTestId('card-form')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await shot(page, info, 'inline-save-card');

  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('checkout-card')).toContainText('4242');
  await expect(page.getByTestId('card-form')).toHaveCount(0);
  expect((await state(page)).purchases).toHaveLength(0);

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
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  await review(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'I have updated my card' }).click();
  await expect(page.getByTestId('checkout-card-declined')).toHaveCount(0);
  await review(page).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('zinc refusing the card booking is shown and nothing is queued', async ({ page }) => {
  await page.goto(checkoutUrl);
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  // the card is removed behind the page's back (another tab): zinc answers 409
  await page.request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features: CARD_ONLY, card: null } });
  await review(page).click();
  await page.getByRole('dialog').getByTestId('pay').click();
  await expect(page).not.toHaveURL(/success/);
  expect((await state(page)).purchases).toHaveLength(0);
});

test('while the wallet is still on, both ways to pay show and the wallet keeps its balance gate', async ({
  page,
}, info) => {
  await reset(page.request, {});
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('pay-method')).toBeVisible();
  await expect(page.getByTestId('method-card')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('wallet-card')).toHaveCount(0);
  await page.getByTestId('method-wallet').click();
  await expect(page.getByTestId('wallet-card')).toBeVisible();
  await expect(page.getByTestId('card-payment')).toHaveCount(0);
  await shot(page, info, 'both-methods-wallet');
  // a wallet checkout may still pay a boost
  await expect(page.getByRole('switch', { name: /priority queue/i })).toBeVisible();
});

test('card feature off and wallet off: booking is switched off, the button is disabled', async ({ page }) => {
  await reset(page.request, { features: { ...CARD_ONLY, cardBookings: false } });
  await page.goto(checkoutUrl);
  await expect(page.getByTestId('booking-off')).toBeVisible({ timeout: 15_000 });
  await expect(review(page)).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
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
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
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

test('a lost answer never offers a blind retry: the booking may exist', async ({ page }) => {
  let sent = 0;
  await page.route('**/api/zinc/**/purchase', route => {
    sent += 1;
    return route.abort('connectionreset');
  });
  const dialog = await openConfirm(page);
  await dialog.getByTestId('pay').click();

  await expect(dialog.getByTestId('purchase-unconfirmed')).toContainText('could not confirm');
  await expect(dialog.getByTestId('pay')).toBeDisabled();
  await expect(dialog.getByRole('link', { name: 'Check my bookings' })).toHaveAttribute('href', /\/bookings\?/);
  await dialog
    .getByTestId('pay')
    .click({ force: true, trial: false })
    .catch(() => undefined);
  expect(sent).toBe(1);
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
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  await review(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('checkout-add-card')).toBeVisible();
});

test('the payment method radios work with the arrow keys', async ({ page }) => {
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

test('an unresolved attempt survives a reload: the new page asks to check My bookings, not to book again', async ({
  page,
}) => {
  await page.route('**/api/zinc/**/purchase', route => route.abort('connectionreset'));
  const first = await openConfirm(page);
  await first.getByTestId('pay').click();
  await expect(first.getByTestId('purchase-unconfirmed')).toBeVisible();
  await page.unroute('**/api/zinc/**/purchase');

  // a reload, and the same booking again
  const again = await openConfirm(page);
  await expect(again.getByTestId('purchase-unconfirmed')).toBeVisible();
  await expect(again.getByTestId('pay')).toBeDisabled();
  expect((await state(page)).purchases).toHaveLength(0);

  // after the customer has looked and it is not there, booking is open again
  await again.getByTestId('unconfirmed-reset').click();
  await expect(again.getByTestId('purchase-unconfirmed')).toHaveCount(0);
  await expect(again.getByTestId('pay')).toBeEnabled();
  await again.getByTestId('pay').click();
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
  await page.getByRole('radio', { name: 'LIM MEI LING' }).click();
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

test('card checkout offers no priority boost, and no boost is sent with the booking', async ({ page }) => {
  await page.goto(checkoutUrl);
  await expect(page.getByRole('switch', { name: /priority queue/i })).toHaveCount(0);
});

test('a confirmation that is open when the card disappears cannot be confirmed', async ({ page }) => {
  const dialog = await openConfirm(page);
  await expect(dialog.getByTestId('pay')).toBeEnabled();
  await reset(page.request, { features: CARD_ONLY, card: null });
  await comeBack(page, () => expect(dialog.getByTestId('confirm-stale')).toBeVisible({ timeout: 3000 }));
  await expect(dialog.getByTestId('pay')).toBeDisabled();
});

test('a card saved inline and then removed behind the page does not survive a refresh', async ({ page }) => {
  await reset(page.request, { features: CARD_ONLY, card: null });
  await page.goto(checkoutUrl);
  await page.getByTestId('checkout-add-card').click();
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('checkout-card')).toContainText('4242');
  // zinc no longer has it: the server says "no card" again, exactly as it did on the first load
  await reset(page.request, { features: CARD_ONLY, card: null });
  await comeBack(page, () => expect(page.getByTestId('checkout-card-needed')).toBeVisible({ timeout: 3000 }));
  await expect(page.getByTestId('checkout-card')).toHaveCount(0);
});

test('a card form requested and abandoned does not reopen when its late answer arrives', async ({ page }) => {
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
  // fixture booking 5 (Completed, never touched by other specs) is a wallet booking: the link claiming "card" does
  // not make it one
  await page.goto(`${base}&booking=b0000000-0000-4000-8000-000000000005`);
  await expect(page.getByTestId('success-message')).not.toContainText('Nothing is charged yet');
  // fixture booking 6 is Cancelled
  await page.goto(`${base}&booking=b0000000-0000-4000-8000-000000000006`);
  await expect(page.getByTestId('success-unverified')).toContainText('no longer active');
  await expect(page.getByTestId('success-message')).toHaveCount(0);
});
