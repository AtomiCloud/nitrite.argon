import { expect } from '@playwright/test';
import { test } from './coverage';
import { mkdir } from 'node:fs/promises';
import { loadLazy, sgtDate } from './helpers';

/**
 * Before/after screenshots of every list page for the row-lists PR
 * (docs/screens/row-lists). Desktop 1440x1000 and phone 390x844, full page.
 *   ROW_SCREENS=before|after pnpm exec playwright test --project=screens tests/e2e/row-lists-screens.spec.ts
 * Customer pages run without roles; admin pages need AUTH_MOCK_ROLES=admin,owner.
 */
const stage = process.env.ROW_SCREENS;
const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
const admin = roles.includes('admin') && roles.includes('owner');
test.skip(stage !== 'before' && stage !== 'after', 'set ROW_SCREENS=before|after');

const date = sgtDate(3);

const CUSTOMER: [name: string, path: string][] = [
  ['schedules', `/schedules?date=${date}&direction=WToJ`],
  ['bookings', '/bookings'],
  ['passengers', '/passengers'],
  ['withdrawals', '/withdrawals'],
  ['transactions', '/transactions'],
];

const ADMIN: [name: string, path: string][] = [
  ['admin-bookings', '/bookings'],
  ['admin-withdrawals', '/withdrawals'],
  ['wallets', '/wallets'],
  ['users', '/users'],
  ['user-detail', '/users/u-0002-aaaa-bbbb-cccc'],
  ['costs', '/costs'],
  ['discounts', '/discounts'],
  ['partner-invoices', '/partners/invoices'],
];

const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 1000 },
] as const;

test(`row-lists ${stage} screens (${admin ? 'admin' : 'customer'})`, async ({ page }) => {
  test.setTimeout(600_000);
  await mkdir('docs/screens/row-lists', { recursive: true });
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const [name, path] of admin ? ADMIN : CUSTOMER) {
      await page.goto(path);
      await expect(page.locator('main').first()).toBeVisible();
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await loadLazy(page);
      // the fixed phone tab bar would be stamped mid-page in a full-page shot: hide it
      if (s.name === 'phone') await page.addStyleTag({ content: 'nav.fixed.bottom-0 { display: none !important; }' });
      await page.waitForTimeout(400);
      await page.screenshot({
        path: `docs/screens/row-lists/${name}-${stage}-${s.name}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    }
  }
});
