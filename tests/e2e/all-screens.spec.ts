import { expect } from '@playwright/test';
import { test } from './coverage';
import { mkdir } from 'node:fs/promises';
import { loadLazy, sgtDate } from './helpers';

/**
 * One phone + one desktop full-page screenshot of EVERY page, for the
 * cross-page consistency review (docs/screens/all). Needs every role:
 *   ALL_SCREENS=1 AUTH_MOCK_ROLES=admin,owner pnpm exec playwright test --project=screens tests/e2e/all-screens.spec.ts
 */
const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
test.skip(!process.env.ALL_SCREENS, 'set ALL_SCREENS=1');
test.skip(!roles.includes('admin') || !roles.includes('owner'), 'needs AUTH_MOCK_ROLES=admin,owner');

const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const date = sgtDate(3);
const flow = `date=${date}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

const PAGES: [name: string, path: string][] = [
  ['landing', '/'],
  ['schedules', `/schedules?date=${date}&direction=WToJ`],
  ['purchase', `/bookings/purchase?${flow}`],
  ['purchase-success', `/bookings/purchase/success?${flow}&booking=${booking(1)}`],
  ['bookings', '/bookings'],
  ['booking-detail', `/bookings/${booking(2)}`],
  ['passengers', '/passengers'],
  ['wallets', '/wallets'],
  ['wallet-detail', '/wallets/w-0001'],
  ['deposit', '/wallets/deposit'],
  ['deposit-success', '/wallets/deposit/success'],
  ['deposit-cancel', '/wallets/deposit/cancel'],
  ['deposit-failed', '/wallets/deposit/failed'],
  ['withdrawals', '/withdrawals'],
  ['withdrawal-detail', '/withdrawals/wd-processing'],
  ['transactions', '/transactions'],
  ['transaction-detail', '/transactions/tx-deposit'],
  ['profile', '/profile'],
  ['terms', '/terms'],
  ['policy', '/policy'],
  ['privacy', '/privacy'],
  ['users', '/users'],
  ['user-detail', '/users/u-0002-aaaa-bbbb-cccc'],
  ['discounts', '/discounts'],
  ['costs', '/costs'],
  ['fees', '/fees'],
  ['stats', '/stats'],
  ['analysis', '/analysis'],
  ['pnl', '/pnl?from=01-11-2026&to=30-11-2026'],
  ['partners', '/partners?from=11-2026&to=11-2026'],
  ['partner-invoices', '/partners/invoices'],
  // empty / error states
  ['empty-bookings', '/bookings?status=Cancelled&userId=mock-user-0002'],
  ['error-booking-missing', `/bookings/${booking(999)}`],
  ['not-found', '/this-page-does-not-exist'],
];

const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 860 },
] as const;

test('screenshot every page', async ({ page }) => {
  test.setTimeout(600_000);
  await mkdir('docs/screens/all', { recursive: true });
  await page.addInitScript(() => {
    Object.assign(window, { Airwallex: { init() {}, redirectToCheckout() {} } });
  });
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error' && m.text().includes('MISSING_MESSAGE')) problems.push(m.text());
  });
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const [name, path] of PAGES) {
      await page.goto(path);
      await expect(page.locator('main, body').first()).toBeVisible();
      await page.waitForLoadState('networkidle').catch(() => undefined);
      // no horizontal page scroll at either size
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 0) problems.push(`${s.name} ${path}: horizontal overflow ${overflow}px`);
      await loadLazy(page);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `docs/screens/all/${name}-${s.name}.png`, fullPage: true, animations: 'disabled' });
    }
  }
  expect(problems).toEqual([]);
});

test('screenshot /register (a signed-in viewer with no zinc account yet)', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-new-user', url: baseURL! }]);
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto('/register');
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/screens/all/register-${s.name}.png`, fullPage: true, animations: 'disabled' });
  }
});
