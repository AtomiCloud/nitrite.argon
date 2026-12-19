import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * The cart: several trips, ONE card payment (zinc quote-lines + submit-lines). "Add to cart" on the checkout, the cart
 * page (list, remove, edit passenger, total from zinc, price-change handling), one confirmation, one submit, a success
 * page listing every booking. Mock zinc: tests/mock-zinc/cart.mjs (+ the flags in cards.mjs).
 * Screenshots: docs/screens/cart/ (phone + desktop).
 */
const CARD_ONLY = { walletTopUp: false, walletWithdrawal: false, walletPurchase: false };
const CART_ON = { ...CARD_ONLY, multiTripSubmit: true, maxLinesPerSubmit: 5 };

type CartLog = {
  submissions: { bookingIds: string[]; key: string }[];
  replays: string[];
  quotes: number;
  requests: { key: string; lines: number; expectedTotal: string }[];
};

async function reset(request: APIRequestContext, features: object = CART_ON, cart: object = {}) {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features } });
  await request.post(`${ZINC_URL}/__mock/cart/reset`, { data: cart });
  await request.post(`${ZINC_URL}/__mock/purchase/reset`, { data: {} });
}
const log = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/cart`)).json()) as CartLog;

const day = sgtDate(3);
const trip = (time: string, direction = 'WToJ') =>
  `/bookings/purchase?date=${day}&direction=${direction}&time=${time}&userId=mock-user-0001`;
const EARLY = '09:30:00'; // 10% off: S$10.80
const NOON = '12:00:00'; // S$12.00

test.beforeEach(async ({ page, request }, info) => {
  await reset(request);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
});
test.afterAll(async ({ request }) => reset(request, CARD_ONLY));

async function shot(page: Page, info: TestInfo, name: string) {
  await mkdir('docs/screens/cart', { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `docs/screens/cart/${name}-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

async function noOverflow(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(wide).toBe(false);
}

/** Open a trip's checkout, pick a saved passenger and add the trip to the cart. */
async function addTrip(page: Page, time: string, passenger = 'TAN AH KOW', direction = 'WToJ') {
  await page.goto(trip(time, direction));
  await page.getByRole('radio', { name: passenger }).click();
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-added')).toBeVisible();
}

const reviewCart = (page: Page) => page.getByTestId('cart-review').filter({ visible: true });

test('the cart is off while zinc has several trips in one payment off', async ({ page, request }, info) => {
  await reset(request, CARD_ONLY);
  await page.goto(trip(EARLY));
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  await expect(page.getByTestId('add-to-cart')).toHaveCount(0);
  await expect(page.getByTestId('cart-badge')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Cart' })).toHaveCount(0);
  await noOverflow(page);
  // the before picture: the checkout as it is without the cart
  await mkdir('docs/screens/cart', { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `docs/screens/cart/before-checkout-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage: true,
    animations: 'disabled',
  });
  // a cart address is a page that does not exist
  await page.goto('/cart');
  await expect(page.getByText('404', { exact: true })).toBeVisible();
});

test('add trips from the checkout, see them in the cart, pay for all with ONE submit', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto(trip(EARLY));
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  await expect(page.getByTestId('cart-offer')).toBeVisible();
  await shot(page, info, 'after-checkout');
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-added-body')).toContainText('1 trip is in your cart');
  await shot(page, info, 'added');

  // add a second trip (another train, another passenger), then view the cart
  await page.getByTestId('cart-add-another').click();
  await addTrip(page, NOON, 'LIM MEI LING');
  await expect(page.getByTestId('cart-added-body')).toContainText('2 trips are in your cart');
  await page.getByTestId('cart-view').click();

  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  await expect(page.getByTestId('cart-count')).toHaveText('2 trips');
  // the total comes from zinc: 10.80 + 12.00
  await expect(page.getByTestId('cart-total')).toHaveText(/22\.80/);
  await expect(page.getByTestId('cart-line-passenger').first()).toHaveText('TAN AH KOW');
  await expect(page.getByTestId('card-payment')).toContainText('4242');
  await expect(page.getByTestId('cart-pay-method')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/wallet|MISSING_MESSAGE/i);
  await noOverflow(page);
  await shot(page, info, 'cart');

  await reviewCart(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('cart-confirm-lines').getByRole('listitem')).toHaveCount(2);
  await expect(dialog.getByTestId('cart-confirm-total')).toHaveText(/22\.80/);
  await expect(dialog.getByTestId('cart-confirm-card-notice')).toContainText('for each seat we secure');
  await shot(page, info, 'confirm');
  await dialog.getByTestId('cart-pay').click();

  // ONE payment, every booking
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  await expect(page.getByTestId('cart-success-message')).toContainText('2 trips are in the queue');
  await expect(page.getByTestId('cart-success-item')).toHaveCount(2);
  await expect(page.getByTestId('cart-success-list')).toContainText('LIM MEI LING');
  await expect(page.locator('body')).not.toContainText(/wallet|balance|MISSING_MESSAGE/i);
  await noOverflow(page);
  await shot(page, info, 'success');
  const l = await log(page);
  expect(l.submissions).toHaveLength(1);
  expect(l.submissions[0]?.bookingIds).toHaveLength(2);
  expect(l.requests).toHaveLength(1);
  expect(l.requests[0]).toMatchObject({ lines: 2, expectedTotal: '22.8' });

  // the cart is cleared on success
  await page.goto('/cart');
  await expect(page.getByTestId('cart-empty')).toBeVisible();
  await expect(page.getByTestId('cart-badge')).toHaveCount(0);
  await shot(page, info, 'empty');
  expect(errors).toEqual([]);
});

test('the cart survives a reload, counts on the nav, removes a trip and re-quotes', async ({ page }) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-add-another').click();
  await addTrip(page, NOON, 'LIM MEI LING');
  await page.getByTestId('cart-view').click();
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  // the count rides on the cart link of the nav (the cart page itself has its own total bar)
  await page.goto('/bookings');
  await expect(page.getByTestId('cart-badge').filter({ visible: true })).toHaveText(/2/);
  await page.goto('/cart');

  await page.reload();
  await expect(page.getByTestId('cart-line')).toHaveCount(2);

  const before = (await log(page)).quotes;
  await page.getByTestId('cart-remove').first().click();
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  await expect(page.getByTestId('cart-total')).toHaveText(/12\.00/);
  expect((await log(page)).quotes).toBeGreaterThan(before);
  await expect(page.getByTestId('cart-count')).toHaveText('1 trip');

  await page.getByTestId('cart-remove').click();
  await expect(page.getByTestId('cart-empty')).toBeVisible();
});

test('the same passenger on the same train is not added twice', async ({ page }) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-add-another').click();
  await page.goto(trip(EARLY));
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByText('already in your cart')).toBeVisible();
  await expect(page.getByTestId('cart-added')).toHaveCount(0);
});

test('a cart holds at most what zinc allows', async ({ page, request }) => {
  await reset(request, { ...CART_ON, maxLinesPerSubmit: 1 });
  await addTrip(page, EARLY);
  await page.getByTestId('cart-add-another').click();
  await page.goto(trip(NOON));
  await page.getByRole('radio', { name: 'LIM MEI LING' }).click();
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByText('Your cart is full (1 trips at most)')).toBeVisible();
});

test('edit who travels on a trip', async ({ page }) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-view').click();
  await expect(page.getByTestId('cart-line-passenger')).toHaveText('TAN AH KOW');
  await page.getByTestId('cart-edit').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'LIM MEI LING' }).click();
  await dialog.getByTestId('cart-edit-save').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('cart-line-passenger')).toHaveText('LIM MEI LING');
  // zinc is asked again for the cart as it now stands
  await expect(page.getByTestId('cart-total')).toHaveText(/10\.80/);

  // an invalid passenger is refused in the sheet
  await page.getByTestId('cart-edit').click();
  await dialog.getByLabel('Full name').fill('');
  await dialog.getByTestId('cart-edit-save').click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[role=alert]').first()).toBeVisible();
});

test('a trip zinc cannot book is marked, and the cart cannot be paid until it is fixed', async ({ page }, info) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-add-another').click();
  // the 22:30 JToW train does not run (mock timetable)
  await addTrip(page, '22:30:00', 'LIM MEI LING', 'JToW');
  await page.getByTestId('cart-view').click();
  await expect(page.getByTestId('cart-line-problem')).toContainText('does not run');
  await expect(page.getByTestId('cart-fix-first')).toBeVisible();
  await expect(reviewCart(page)).toBeDisabled();
  await noOverflow(page);
  await shot(page, info, 'problem');
  await page.getByTestId('cart-remove').last().click();
  await expect(page.getByTestId('cart-line-problem')).toHaveCount(0);
  await expect(reviewCart(page)).toBeEnabled();
});

test('the price moved while the confirmation was open: nothing is booked, the new total is shown', async ({
  page,
}, info) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-view').click();
  await expect(page.getByTestId('cart-total')).toHaveText(/10\.80/);
  await reviewCart(page).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // zinc's price moves under the open confirmation
  await page.request.post(`${ZINC_URL}/__mock/cart/reset`, { data: { bump: 1 } });
  await page.getByTestId('cart-pay').click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('cart-price-changed')).toBeVisible();
  await expect(page.getByTestId('cart-total')).toHaveText(/11\.80/);
  await expect(page).toHaveURL(/\/cart$/);
  await noOverflow(page);
  await shot(page, info, 'price-changed');
  expect((await log(page)).submissions).toHaveLength(0);

  // confirming again pays the new total
  await reviewCart(page).click();
  await expect(page.getByTestId('cart-confirm-total')).toHaveText(/11\.80/);
  await page.getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/cart\/success/);
  expect((await log(page)).submissions).toHaveLength(1);
});

test('a lost answer never books twice: the retry re-sends the same key and gets the same bookings', async ({
  page,
  request,
}, info) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-add-another').click();
  await addTrip(page, NOON, 'LIM MEI LING');
  await page.getByTestId('cart-view').click();
  await request.post(`${ZINC_URL}/__mock/cart/reset`, { data: { loseAnswer: true } });
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();

  // no definite answer: the dialog says so, and only a retry with the same key is offered
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  await expect(page.getByTestId('cart-pay')).toBeDisabled();
  await shot(page, info, 'unconfirmed');
  await page.getByTestId('cart-retry').click();

  await expect(page).toHaveURL(/\/cart\/success/);
  await expect(page.getByTestId('cart-success-item')).toHaveCount(2);
  const l = await log(page);
  expect(l.submissions).toHaveLength(1);
  expect(l.replays).toHaveLength(1);
  expect(l.requests).toHaveLength(2);
  expect(l.requests[0]?.key).toBe(l.requests[1]?.key);
});

test('the payment step is a method picker: PayNow stays hidden until zinc says payNowBookings', async ({
  page,
  request,
}, info) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-view').click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByTestId('cart-pay-method')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('PayNow');

  await reset(request, { ...CART_ON, payNowEnabled: true, payNowBookings: true });
  await page.reload();
  await expect(page.getByTestId('cart-pay-method')).toBeVisible();
  await expect(page.getByTestId('cart-method-card')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('cart-method-paynow')).toContainText('One QR for the whole cart');
  await noOverflow(page);
  await shot(page, info, 'method-picker');
});

test('no card on file: Book points at the card step', async ({ page, request }) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-view').click();
  await expect(page).toHaveURL(/\/cart$/);
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features: CART_ON, card: null } });
  await page.reload();
  await expect(page.getByTestId('checkout-card-needed')).toBeVisible();
  await reviewCart(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await log(page)).submissions).toHaveLength(0);
});

test('a reload after a lost answer cannot pay again: the page asks to check, and the retry replays the same bookings', async ({
  page,
  request,
}) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-add-another').click();
  await addTrip(page, NOON, 'LIM MEI LING');
  await page.getByTestId('cart-view').click();
  await expect(page).toHaveURL(/\/cart$/);
  await request.post(`${ZINC_URL}/__mock/cart/reset`, { data: { loseAnswer: true } });
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();

  // the customer reloads: zinc now has these bookings, so the quote flags them, but nothing new may be paid and the
  // unresolved attempt is offered
  await page.reload();
  await expect(page.getByTestId('cart-unresolved')).toBeVisible();
  await expect(reviewCart(page)).toBeDisabled();
  await page.getByTestId('cart-resume').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  await expect(page.getByTestId('cart-pay')).toBeDisabled();
  await page.getByTestId('cart-retry').click();

  await expect(page).toHaveURL(/\/cart\/success/);
  await expect(page.getByTestId('cart-success-item')).toHaveCount(2);
  const l = await log(page);
  expect(l.submissions).toHaveLength(1);
  expect(l.replays).toHaveLength(1);
  expect(l.requests).toHaveLength(2);
  expect(l.requests[0]?.key).toBe(l.requests[1]?.key);
  expect(l.requests[0]?.expectedTotal).toBe(l.requests[1]?.expectedTotal);
});

test('a trip added in another tab invalidates an open confirmation, and is never wiped by paying', async ({ page }) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-view').click();
  await expect(page).toHaveURL(/\/cart$/);
  await reviewCart(page).click();
  await expect(page.getByTestId('cart-confirm')).toBeVisible();

  // another tab of the same browser adds a trip while the confirmation is open
  const other = await page.context().newPage();
  await other.setViewportSize(page.viewportSize() ?? { width: 390, height: 844 });
  await addTrip(other, NOON, 'LIM MEI LING');
  await other.close();

  // what was approved is no longer the cart: Book is disabled until the customer looks again
  await expect(page.getByTestId('cart-confirm-stale')).toBeVisible();
  await expect(page.getByTestId('cart-pay')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  expect((await log(page)).submissions).toHaveLength(0);
});

test('a browser that will not keep the cart says so, and shows nothing as added', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto(trip(EARLY));
  await page.getByRole('radio', { name: 'TAN AH KOW' }).click();
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByText('would not save the cart')).toBeVisible();
  await expect(page.getByTestId('cart-added')).toHaveCount(0);
});

test('the check-and-retry offer stays reachable even when the cart has been emptied', async ({ page, request }) => {
  await addTrip(page, EARLY);
  await page.getByTestId('cart-view').click();
  await expect(page).toHaveURL(/\/cart$/);
  await request.post(`${ZINC_URL}/__mock/cart/reset`, { data: { loseAnswer: true } });
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  await page.keyboard.press('Escape');

  // the customer removes the trip: the cart is empty, but the payment with no known outcome is still offered
  await page.getByTestId('cart-remove').click();
  await expect(page.getByTestId('cart-empty')).toBeVisible();
  await expect(page.getByTestId('cart-unresolved')).toBeVisible();
  await page.getByTestId('cart-resume').click();
  await page.getByTestId('cart-retry').click();
  await expect(page).toHaveURL(/\/cart\/success/);
  expect((await log(page)).submissions).toHaveLength(1);
});
