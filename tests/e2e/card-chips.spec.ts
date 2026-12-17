import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { ADMIN_RUN } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Booking payment chips (CARD-V1 section 1 / 6.5) for card bookings, against the trips mock (card fixtures b2 queued,
 * b3 buying, b5 completed, b6 cancelled, b10 terminated; b1 is a wallet booking; b4 is a completed card booking that
 * trips.spec terminates, so only the desktop project uses it, before trips.spec runs) and the cards mock
 * (the viewer's card). The mock sends what zinc sends for a card booking: status, paymentMethod and the payment summary
 * (paymentState / paymentAmount / cardBrand / cardLast4 / refundState / refundAmount), so the chips say Held, Paid,
 * Payment issue, Not charged and Refund pending / sent. Without a payment summary (an older zinc) the chip is the
 * neutral "Card booking" (unit-tested).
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
  await expect(chipOf(page, 2)).toHaveText('Waiting for KTMB release · not charged yet');
  await expect(chipOf(page, 2)).toHaveAttribute('data-kind', 'waiting');
  await expect(chipOf(page, 3)).toHaveText('Seat found · buying your ticket');
  // completed: the money was taken, and zinc names the card it was taken from
  await expect(chipOf(page, 5)).toHaveText(/^Paid · .*10\.80 · Visa ending 4242$/);
  await expect(chipOf(page, 5)).toHaveAttribute('data-kind', 'paid');
  // cancelled: the hold was released
  await expect(chipOf(page, 6)).toHaveText(/^Not charged · Visa ending 4242$/);
  // the ticket came but the capture failed: zinc is chasing it
  await expect(chipOf(page, 8)).toHaveText(/^Payment issue · we are retrying/);
  await expect(chipOf(page, 8)).toHaveAttribute('data-kind', 'paymentIssue');
  // terminated: the remainder is on its way back; refunded: all of it went back
  await expect(chipOf(page, 10)).toHaveText(/^Refund pending · .*5\.80 · Visa ending 4242$/);
  await expect(chipOf(page, 10)).toHaveAttribute('data-kind', 'refundPending');
  await expect(chipOf(page, 9)).toHaveText(/^Refund sent · .*10\.80/);
  await expect(chipOf(page, 9)).toHaveAttribute('data-kind', 'refundSent');
  // b1 is a wallet booking: status only
  await expect(chipOf(page, 1)).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
  await shot(page, info, 'list-active-card');
});

test('a terminated card booking shows its refund on the detail page', async ({ page }) => {
  await page.goto(`/bookings/${id(10)}`);
  await expect(detailChip(page)).toHaveText(/^Refund pending · .*5\.80 · Visa ending 4242$/);
  await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
});

test('detail page: the card is paid, and terminating tells the customer the refund goes to the card', async ({
  page,
}, info) => {
  // trips.spec terminates b4 in the desktop project; the mobile project runs after it
  test.skip(info.project.name !== 'desktop', 'b4 is terminated by trips.spec before the mobile project runs');
  await page.goto(`/bookings/${id(4)}`);
  await expect(detailChip(page)).toHaveText(/^Paid · .*10\.80 · Visa ending 4242$/);
  await page.getByTestId('terminate-booking').click();
  const dialog = page.getByRole('dialog');
  // zinc WP7 refunds the remainder to the card once KTMB confirms the cancellation
  await expect(dialog).toContainText('refunded to your card once KTMB confirms the cancellation');
  await expect(dialog).not.toContainText(/wallet/i);
  await expect(dialog).not.toContainText(/wallet/i);
});

test('with a declined card a queued booking is paused, and the chip leads to the manage-card page', async ({
  page,
}, info) => {
  test.skip(ADMIN_RUN, "customer view: an admin's own card is never asked, so no booking turns Paused");
  await reset(page.request, {
    features: { walletTopUp: false, walletWithdrawal: false, walletPurchase: false },
    card: { status: 'Invalid', last4: '0002', canReactivate: true },
  });
  await page.goto('/bookings');
  const chip = chipOf(page, 2);
  await expect(chip).toHaveText(/Paused · update your card/);
  await expect(chip).toHaveAttribute('data-kind', 'paused');
  // bookings that are not waiting for a seat do not turn "Paused"
  await expect(chipOf(page, 3)).toHaveText('Seat found · buying your ticket');
  await shot(page, info, 'list-paused');
  await chip.getByRole('link').click();
  await expect(page).toHaveURL(/\/payment-methods$/);
});

test('with no card on file a queued booking is paused too', async ({ page }) => {
  test.skip(ADMIN_RUN, "customer view: an admin's own card is never asked, so no booking turns Paused");
  await reset(page.request, {
    features: { walletTopUp: false, walletWithdrawal: false, walletPurchase: false },
    card: null,
  });
  await page.goto(`/bookings/${id(2)}`);
  await expect(detailChip(page)).toHaveText(/Paused · update your card/);
});
