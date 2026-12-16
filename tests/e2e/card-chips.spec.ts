import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * Booking payment chips (CARD-V1 section 1 / 6.5) for card bookings, against the trips mock (card fixtures b2 queued,
 * b3 buying, b5 completed, b6 cancelled, b10 terminated; b1 is a wallet booking; b4 is a completed card booking that
 * trips.spec terminates, so only the desktop project uses it, before trips.spec runs) and the cards mock
 * (the viewer's card). The mock sends only what real zinc sends for a booking (status, paymentMethod): no charge or refund
 * state, so a completed or terminated card booking shows the neutral "Card booking" chip, never "Paid" or "Refund pending".
 * "Paused - update your card" links to /payment-methods.
 * Screenshots: docs/screens/card-chips/ (desktop + phone).
 */
const id = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const chipOf = (page: Page, n: number) => page.locator(`[data-booking-id="${id(n)}"] [data-testid=payment-chip]`);
const detailChip = (page: Page) => page.getByTestId('booking-summary').getByTestId('payment-chip');

async function reset(request: APIRequestContext, body: object = {}) {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: body });
}

test.beforeEach(async ({ page, request }, info) => {
  await reset(request, { features: { walletTopUp: false, walletWithdrawal: false, walletPurchase: false } });
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
});
test.afterAll(async ({ request }) => reset(request));

async function shot(page: Page, info: TestInfo, name: string) {
  await mkdir('docs/screens/card-chips', { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `docs/screens/card-chips/${name}-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

test('the list shows a chip per card booking and none on a wallet booking', async ({ page }, info) => {
  await page.goto('/bookings');
  await expect(page.getByTestId('booking-card').first()).toBeVisible();
  await expect(chipOf(page, 2)).toHaveText('Waiting · not charged yet');
  await expect(chipOf(page, 2)).toHaveAttribute('data-kind', 'waiting');
  await expect(chipOf(page, 3)).toHaveText('Seat found · buying your ticket');
  // completed: zinc returns no capture state, so the chip makes no money claim
  await expect(chipOf(page, 5)).toHaveText('Card booking');
  await expect(chipOf(page, 5)).toHaveAttribute('data-kind', 'card');
  await expect(chipOf(page, 6)).toHaveText('Not charged');
  // b1 is a wallet booking: status only
  await expect(chipOf(page, 1)).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
  await shot(page, info, 'list-active-card');
});

test('a terminated card booking makes no refund claim on the detail page', async ({ page }) => {
  await page.goto(`/bookings/${id(10)}`);
  await expect(detailChip(page)).toHaveText('Card booking');
  await expect(page.getByTestId('booking-summary')).not.toContainText(/refund pending|refund sent/i);
});

test('detail page: neutral chip, and terminating promises no card refund until zinc can pay one', async ({
  page,
}, info) => {
  // trips.spec terminates b4 in the desktop project; the mobile project runs after it
  test.skip(info.project.name !== 'desktop', 'b4 is terminated by trips.spec before the mobile project runs');
  await page.goto(`/bookings/${id(4)}`);
  await expect(detailChip(page)).toHaveText('Card booking');
  await expect(page.locator('body')).not.toContainText(/\bPaid\b/);
  await page.getByTestId('terminate-booking').click();
  const dialog = page.getByRole('dialog');
  // zinc main rejects terminating a card booking and has no card refund yet (zinc WP7): no refund is promised
  await expect(dialog).toContainText('termination fee');
  await expect(dialog).not.toContainText(/refund/i);
  await expect(dialog).not.toContainText(/wallet/i);
});

test('with a declined card a queued booking is paused, and the chip leads to the manage-card page', async ({
  page,
}, info) => {
  await reset(page.request, {
    features: { walletTopUp: false, walletWithdrawal: false, walletPurchase: false },
    card: { status: 'Invalid', last4: '0002', canReactivate: true },
  });
  await page.goto('/bookings');
  const chip = chipOf(page, 2);
  await expect(chip).toHaveText('Paused · update your card');
  await expect(chip).toHaveAttribute('data-kind', 'paused');
  // bookings that are not waiting for a seat do not turn "Paused"
  await expect(chipOf(page, 3)).toHaveText('Seat found · buying your ticket');
  await shot(page, info, 'list-paused');
  await chip.getByRole('link').click();
  await expect(page).toHaveURL(/\/payment-methods$/);
});

test('with no card on file a queued booking is paused too', async ({ page }) => {
  await reset(page.request, {
    features: { walletTopUp: false, walletWithdrawal: false, walletPurchase: false },
    card: null,
  });
  await page.goto(`/bookings/${id(2)}`);
  await expect(detailChip(page)).toHaveText('Paused · update your card');
});
