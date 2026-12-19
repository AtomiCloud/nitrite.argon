import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { pickSavedPassenger, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * PayNow: pay up front with ONE QR, for the cart and for a single trip. zinc paynow-orders (mock: tests/mock-zinc/
 * paynow.mjs): refund details, the QR page (amount, countdown, Save QR, polling), paid / expired / cancelled, and the
 * trips leaving the cart only once the order is paid.
 * Screenshots: docs/screens/paynow/ (phone + desktop).
 */
const FEATURES = {
  walletTopUp: false,
  walletWithdrawal: false,
  walletPurchase: false,
  multiTripSubmit: true,
  maxLinesPerSubmit: 5,
  payNowEnabled: true,
  payNowBookings: true,
};
const PROFILE = { legalName: 'Tan Ah Kow', phone: '+6591234567' };

type PayNowLog = {
  orders: { orderId: string; status: string; key: string; bookingIds: string[]; total: string }[];
  requests: { method: string; path: string; key?: string }[];
};

async function reset(request: APIRequestContext, paynow: object = { profile: PROFILE }, features: object = FEATURES) {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features } });
  await request.post(`${ZINC_URL}/__mock/cart/reset`, {});
  await request.post(`${ZINC_URL}/__mock/purchase/reset`, { data: {} });
  await request.post(`${ZINC_URL}/__mock/paynow/reset`, { data: paynow });
}
const log = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/paynow`)).json()) as PayNowLog;
const payNow = (page: Page, action: string, data: object = {}) =>
  page.request.post(`${ZINC_URL}/__mock/paynow/${action}`, { data });

const day = sgtDate(3);
const trip = (time: string, direction = 'WToJ') =>
  `/bookings/purchase?date=${day}&direction=${direction}&time=${time}&userId=mock-user-0001`;
const EARLY = '09:30:00'; // S$10.80
const NOON = '12:00:00'; // S$12.00

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page, request }, info) => {
  await reset(request);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
});
// leave the mock as a fresh server has it (every default), for whichever spec runs next on this server
test.afterAll(async ({ request }) => reset(request, {}, {}));

async function shot(page: Page, info: TestInfo, name: string) {
  await mkdir('docs/screens/paynow', { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `docs/screens/paynow/${name}-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

async function noOverflow(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(wide).toBe(false);
}

async function addTrip(page: Page, time: string, passenger = 'TAN AH KOW') {
  await page.goto(trip(time));
  await pickSavedPassenger(page, passenger);
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-added')).toBeVisible();
}

const reviewCart = (page: Page) => page.getByTestId('cart-review').filter({ visible: true });

/** One-trip checkout: Review, retried until the confirmation is up (a press before hydration does nothing). */
async function reviewTrip(page: Page) {
  // a press before hydration does nothing (no quote is asked): press again until the quote is on its way, then wait
  for (let i = 0; i < 4; i++) {
    const asked = page
      .waitForRequest(r => r.url().includes('quote-lines'), { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    await page.getByTestId('review').filter({ visible: true }).click();
    if (await asked) break;
  }
  await expect(page.getByTestId('cart-confirm')).toBeVisible({ timeout: 60_000 });
}

/** Two trips in the cart, PayNow picked, ready to review. */
async function cartWithPayNow(page: Page) {
  await addTrip(page, EARLY);
  // leave through the dialog's own link, as a customer does
  await page.getByTestId('cart-add-another').click();
  await addTrip(page, NOON, 'LIM MEI LING');
  await page.goto('/cart');
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  await page.getByTestId('cart-method-paynow').click();
}

test('the cart pays with PayNow: refund details, one QR for both trips, paid, trips leave the cart', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await cartWithPayNow(page);

  // the refund details were saved earlier: shown, not asked for again
  await expect(page.getByTestId('paynow-profile-name')).toHaveText('Tan Ah Kow');
  await expect(page.getByTestId('paynow-profile-phone')).toHaveText('+65 9123 4567');
  await noOverflow(page);
  await shot(page, info, 'cart-paynow');

  await reviewCart(page).click();
  const dialog = page.getByTestId('cart-confirm');
  await expect(dialog.getByTestId('cart-confirm-paynow-notice')).toContainText('You pay now');
  await expect(dialog.getByTestId('cart-confirm-total')).toHaveText('$22.80');
  await shot(page, info, 'confirm');
  await dialog.getByTestId('cart-pay').click();

  // ONE order for both trips, and its QR page
  await expect(page).toHaveURL(/\/paynow\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId('paynow-amount')).toHaveText('$22.80');
  await expect(page.getByTestId('paynow-qr')).toBeVisible();
  await expect(page.getByTestId('paynow-countdown')).toHaveText(/^\d+:\d{2}$/);
  await expect(page.getByTestId('paynow-save-qr')).toBeEnabled();
  await expect(page.getByTestId('paynow-open-page')).toHaveAttribute('href', /pa\/redirect/);
  await noOverflow(page);
  await shot(page, info, 'qr');
  let l = await log(page);
  expect(l.orders).toHaveLength(1);
  expect(l.orders[0]?.bookingIds).toHaveLength(2);

  // paid in the banking app: the page notices on its next poll
  await payNow(page, 'pay');
  await expect(page.getByTestId('paynow-paid')).toBeVisible({ timeout: 10_000 });
  await shot(page, info, 'paid');
  await page.getByRole('link', { name: 'See my bookings' }).click();
  await expect(page).toHaveURL(/\/cart\/success/);
  await expect(page.getByTestId('cart-success-item')).toHaveCount(2);

  // the paid trips are gone from the cart
  await page.goto('/cart');
  await expect(page.getByTestId('cart-empty')).toBeVisible();
  l = await log(page);
  expect(l.orders).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('the first poll can already say Paid (the demo sandbox pays by itself)', async ({ page, request }) => {
  await reset(request, { profile: PROFILE, autoPayMs: 1 });
  await cartWithPayNow(page);
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-paid')).toBeVisible({ timeout: 15_000 });
});

test('without refund details the cart asks for them, validates, saves, then pays', async ({ page, request }, info) => {
  await reset(request, { profile: null });
  await cartWithPayNow(page);
  await expect(page.getByTestId('paynow-form')).toBeVisible();
  await shot(page, info, 'refund-details');

  // Review without details points at the form instead of paying
  await reviewCart(page).click();
  await expect(page.getByTestId('cart-confirm')).toHaveCount(0);

  // wrong details are explained next to the field, nothing is sent
  await page.getByTestId('paynow-name').fill('1');
  await page.getByTestId('paynow-phone').fill('1234');
  await page.getByTestId('paynow-save').click();
  await expect(page.getByText('Enter your full name as shown on your bank account.')).toBeVisible();
  await expect(page.getByText('Enter a Singapore mobile number')).toBeVisible();

  await page.getByTestId('paynow-name').fill('  Lim  Mei Ling ');
  await page.getByTestId('paynow-phone').fill('9123 4567');
  await page.getByTestId('paynow-save').click();
  await expect(page.getByTestId('paynow-profile-name')).toHaveText('Lim Mei Ling');
  await expect(page.getByTestId('paynow-profile-phone')).toHaveText('+65 9123 4567');

  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-qr')).toBeVisible();
  const l = await log(page);
  expect(l.orders).toHaveLength(1);
});

test('refund details can be changed', async ({ page }) => {
  await cartWithPayNow(page);
  await page.getByTestId('paynow-edit').click();
  await expect(page.getByTestId('paynow-name')).toHaveValue('Tan Ah Kow');
  await page.getByTestId('paynow-phone').fill('81234567');
  await page.getByTestId('paynow-save').click();
  await expect(page.getByTestId('paynow-profile-phone')).toHaveText('+65 8123 4567');
});

test('an expired QR says so, charges nothing and leaves the trips in the cart', async ({ page, request }, info) => {
  await reset(request, { profile: PROFILE, ttlSeconds: 3 });
  await cartWithPayNow(page);
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-order')).toBeVisible();
  await expect(page.getByTestId('paynow-expired')).toBeVisible({ timeout: 20_000 });
  await shot(page, info, 'expired');
  await page.getByRole('link', { name: 'Back to cart' }).click();
  await expect(page).toHaveURL(/\/cart$/);
  // the QR's bookings were cancelled, so the same trips can be tried again
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  await expect(page.getByTestId('cart-line-problem')).toHaveCount(0);
});

test('cancelling the QR asks first, leaves the trips in the cart, and cancel can lose to a payment', async ({
  page,
}, info) => {
  await cartWithPayNow(page);
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await page.getByTestId('paynow-cancel').click();
  await expect(page.getByTestId('paynow-cancel-dialog')).toBeVisible();
  await shot(page, info, 'cancel');
  await page.getByTestId('paynow-cancel-yes').click();
  await expect(page.getByTestId('paynow-cancelled')).toBeVisible();
  await page.getByRole('link', { name: 'Back to cart' }).click();
  await expect(page.getByTestId('cart-line')).toHaveCount(2);

  // again, but the payment lands first: the answer to Cancel is Paid, shown as the paid screen
  await page.getByTestId('cart-method-paynow').click();
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-order')).toBeVisible();
  await payNow(page, 'pay');
  await page.getByTestId('paynow-cancel').click();
  await page.getByTestId('paynow-cancel-yes').click();
  await expect(page.getByTestId('paynow-paid')).toBeVisible();
});

test('PayNow being unavailable books and charges nothing; a retry makes the order', async ({ page, request }) => {
  await reset(request, { profile: PROFILE, failNext: true });
  await cartWithPayNow(page);
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByText('PayNow is not available right now')).toBeVisible();
  expect((await log(page)).orders).toHaveLength(0);
  await expect(page.getByTestId('cart-unconfirmed')).toHaveCount(0);

  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-qr')).toBeVisible();
  expect((await log(page)).orders).toHaveLength(1);
});

test('a lost answer: the retry replays the same order (same key), never a second one', async ({ page, request }) => {
  await reset(request, { profile: PROFILE, loseAnswer: true });
  await cartWithPayNow(page);
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  await page.getByTestId('cart-retry').click();
  await expect(page.getByTestId('paynow-qr')).toBeVisible();
  const l = await log(page);
  expect(l.orders).toHaveLength(1);
  const keys = l.requests.filter(r => r.method === 'POST' && r.path.endsWith('/paynow-orders')).map(r => r.key);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

test('PayNow is hidden while zinc has it off', async ({ page, request }) => {
  await reset(request, { profile: PROFILE }, { ...FEATURES, payNowBookings: false });
  await addTrip(page, EARLY);
  await page.goto('/cart');
  await expect(page.getByTestId('cart-method-paynow')).toHaveCount(0);
  await page.goto(trip(EARLY));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await expect(page.getByTestId('method-paynow')).toHaveCount(0);
});

test('one trip pays with PayNow from the checkout, with no cart', async ({ page, request }, info) => {
  await reset(request, { profile: PROFILE }, { ...FEATURES, multiTripSubmit: false });
  await page.goto(trip(EARLY));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await expect(page.getByTestId('add-to-cart')).toHaveCount(0);
  await page.getByTestId('method-paynow').click();
  await expect(page.getByTestId('paynow-profile-name')).toHaveText('Tan Ah Kow');
  await noOverflow(page);
  await shot(page, info, 'checkout-paynow');

  await reviewTrip(page);
  await expect(page.getByTestId('cart-confirm-total')).toHaveText('$10.80');
  await page.getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/paynow\//);
  await expect(page.getByTestId('paynow-amount')).toHaveText('$10.80');
  await payNow(page, 'pay');
  await expect(page.getByTestId('paynow-paid')).toBeVisible({ timeout: 10_000 });
});

test('an order that is not this customer’s is "not found"', async ({ page }) => {
  await page.goto('/paynow/00000000-0000-4000-8000-000000000000');
  await expect(page.getByTestId('paynow-missing')).toBeVisible();
});

test('leaving the QR page never strands the order: the cart offers to resume it, and it goes away once paid', async ({
  page,
}) => {
  await cartWithPayNow(page);
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-qr')).toBeVisible();

  // the customer closes the page and comes back through the cart
  await page.goto('/cart');
  await expect(page.getByTestId('paynow-resume')).toBeVisible();
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  await page.getByRole('link', { name: 'Resume payment' }).click();
  await expect(page.getByTestId('paynow-qr')).toBeVisible();

  await payNow(page, 'pay');
  await expect(page.getByTestId('paynow-paid')).toBeVisible({ timeout: 10_000 });
  await page.goto('/cart');
  await expect(page.getByTestId('cart-empty')).toBeVisible();
  await expect(page.getByTestId('paynow-resume')).toHaveCount(0);
});

test('an order that ended unpaid is no longer offered for resuming, and its trips stay in the cart', async ({
  page,
  request,
}) => {
  await reset(request, { profile: PROFILE, ttlSeconds: 3 });
  await cartWithPayNow(page);
  await reviewCart(page).click();
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-expired')).toBeVisible({ timeout: 20_000 });
  await page.goto('/cart');
  await expect(page.getByTestId('paynow-resume')).toHaveCount(0);
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
});

test('while refund details are being edited nothing can be confirmed', async ({ page }) => {
  await cartWithPayNow(page);
  await page.getByTestId('paynow-edit').click();
  await reviewCart(page).click();
  await expect(page.getByTestId('cart-confirm')).toHaveCount(0);
  await page.getByTestId('paynow-phone').fill('81234567');
  await page.getByTestId('paynow-save').click();
  await expect(page.getByTestId('paynow-profile-phone')).toHaveText('+65 8123 4567');
  await reviewCart(page).click();
  await expect(page.getByTestId('cart-confirm')).toBeVisible();
});

test('one trip, a lost answer, a reload: the checkout offers to check the payment and replays the same order', async ({
  page,
  request,
}) => {
  await reset(request, { profile: PROFILE, loseAnswer: true }, { ...FEATURES, multiTripSubmit: false });
  await page.goto(trip(EARLY));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await page.getByTestId('method-paynow').click();
  await reviewTrip(page);
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();

  await page.goto(trip(EARLY));
  await expect(page.getByTestId('cart-unresolved')).toBeVisible();
  await page.getByTestId('cart-resume').click();
  await page.getByTestId('cart-retry').click();
  await expect(page).toHaveURL(/\/paynow\//);
  const l = await log(page);
  expect(l.orders).toHaveLength(1);
  const keys = l.requests.filter(r => r.method === 'POST' && r.path.endsWith('/paynow-orders')).map(r => r.key);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

test('a one-trip order that ends unpaid sends the customer back to find a trip (there is no cart)', async ({
  page,
  request,
}) => {
  await reset(request, { profile: PROFILE, ttlSeconds: 3 }, { ...FEATURES, multiTripSubmit: false });
  await page.goto(trip(EARLY));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await page.getByTestId('method-paynow').click();
  await reviewTrip(page);
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('paynow-expired')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('link', { name: 'Find a trip' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to cart' })).toHaveCount(0);
});
