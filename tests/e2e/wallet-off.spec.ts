import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { ADMIN_RUN, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Card-only SnatcherSeal (W3): with every wallet flag false, no customer page may mention the wallet, a balance or a
 * deposit, and the wallet routes are gone. The card stays. Admin-only wallet tools are not covered here (kept on purpose).
 */
const OFF = { walletTopUp: false, walletWithdrawal: false, walletPurchase: false };
const WALLET_WORDS = /wallet|balance|deposit|top.?up|withdraw/i;

test.beforeEach(async ({ request }) => {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features: OFF } });
});
test.afterAll(async ({ request }) => {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: {} });
});

async function expectNoWalletCopy(page: Page, path: string) {
  await page.goto(path);
  await page.getByRole('heading').first().waitFor();
  const text = (await page.locator('body').innerText()).replace(
    /Delivery, Cancellation & Refund Policy|Terms of Use|Privacy Policy/g,
    '',
  );
  expect(text, path).not.toMatch(WALLET_WORDS);
}

for (const path of [
  '/bookings?userId=mock-user-0001',
  '/passengers?userId=mock-user-0001',
  '/profile',
  '/payment-methods',
  '/schedules',
]) {
  test(`no wallet copy on ${path}`, async ({ page }) => {
    await expectNoWalletCopy(page, path);
  });
}

test('the account menu has no Transactions or Withdrawals', async ({ page }) => {
  test.skip(ADMIN_RUN, 'customer view: admins keep the staff wallet tools');
  await page.goto('/profile');
  await page
    .getByRole('button', { name: /open menu|account/i })
    .first()
    .click();
  await expect(page.getByRole('link', { name: 'Transactions' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Withdrawals' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Payment methods' })).toBeVisible();
});

test('the wallet routes are gone', async ({ page }) => {
  test.skip(ADMIN_RUN, 'customer view: admins keep the staff wallet tools');
  for (const path of ['/transactions', '/transactions/tx-deposit', '/wallets/deposit', '/withdrawals']) {
    await page.goto(path);
    await expect(page.getByText('404', { exact: true }), path).toBeVisible();
  }
});

test('admins keep the wallet screens and the Transactions link (staff tools)', async ({ page }) => {
  test.skip(!ADMIN_RUN, 'needs AUTH_MOCK_ROLES=admin');
  await page.goto('/profile');
  await page
    .getByRole('button', { name: /open menu|account/i })
    .first()
    .click();
  await expect(page.getByRole('link', { name: 'Transactions' })).toBeVisible();
  for (const path of ['/transactions', '/withdrawals']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }), path).toBeVisible();
    await expect(page.getByText('404', { exact: true }), path).toHaveCount(0);
  }
});

// the success page only claims a booking zinc returns for the viewer: fixture booking 5 (Completed, never touched by
// other specs) belongs to mock-user-0001
const BOOKING = 'b0000000-0000-4000-8000-000000000005';

test('the success page shows no wallet balance while the wallet is off, whatever the link says', async ({ page }) => {
  for (const method of ['&method=card', '&method=wallet', '']) {
    await page.goto(
      `/bookings/purchase/success?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001${method}&booking=${BOOKING}`,
    );
    await expect(page.getByTestId('success-message')).toBeVisible();
    await expect(page.getByTestId('success-balance')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(WALLET_WORDS);
  }
});

// DRAFT card-only legal copy (needs owner approval): refunds go to the card, nothing to deposit or withdraw.
for (const path of ['/policy', '/terms']) {
  test(`${path} reads card-only while the wallet is off`, async ({ page }) => {
    await expectNoWalletCopy(page, path);
    await expect(page.locator('article')).toContainText(/refund(ed)? .*card|card refunds?/i);
  });

  test(`${path} keeps the wallet copy once a wallet feature is back on`, async ({ page, request }) => {
    await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features: { walletPurchase: true } } });
    await page.goto(path);
    await expect(page.locator('article')).toContainText(/wallet/i);
  });
}
