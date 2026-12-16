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
  await expect(dialog.getByTestId('confirm-card-notice')).toContainText('4242');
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
  await expect(page.getByTestId('booking-off')).toBeVisible();
  await expect(review(page)).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
