import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { loadLazy, sgtDate } from './helpers';

/**
 * "Current" screenshots of every component family for the Mobbin design audit
 * (docs/design/mobbin-audit.md → docs/screens/mobbin-audit/). Desktop 1440x1000 and phone 390x844.
 *   MOBBIN_AUDIT=1 pnpm exec playwright test --project=screens tests/e2e/mobbin-audit-screens.spec.ts
 *   MOBBIN_AUDIT=1 AUTH_MOCK_ROLES=admin,owner pnpm exec playwright test --project=screens tests/e2e/mobbin-audit-screens.spec.ts
 * The customer run shoots the customer families, the admin run the admin tables and a toast.
 */
test.skip(!process.env.MOBBIN_AUDIT, 'set MOBBIN_AUDIT=1');
const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
const admin = roles.includes('admin') && roles.includes('owner');
/** comma-separated shot names to (re)take only those */
const only = process.env.MOBBIN_ONLY?.split(',');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/mobbin-audit';
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const date = sgtDate(3);
const flow = `date=${date}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

type Size = { name: 'desktop' | 'phone'; width: number; height: number };
const sizes: Size[] = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
];

type Shot = {
  name: string;
  path: string;
  /** full page instead of the first viewport (the phone tab bar is hidden then) */
  full?: boolean;
  /** steps after load: open a popover, a dialog, ... */
  act?: (page: Page, size: Size) => Promise<void>;
  /** undo what `act` changed in the mock, so the next shot (and the other viewport) sees the same data */
  restore?: (page: Page) => Promise<void>;
};

const policyToggle = (p: Page) => p.locator('[data-testid=policy-toggle]:visible').first();

const CUSTOMER: Shot[] = [
  { name: 'buttons', path: '/' },
  { name: 'inputs', path: '/passengers', act: p => p.getByTestId('create-passenger').first().click() },
  {
    name: 'date-picker',
    path: `/schedules?date=${date}&direction=WToJ`,
    act: p => p.getByTestId('date-picker-trigger').first().click(),
  },
  { name: 'nav', path: '/bookings' },
  {
    name: 'nav-account',
    path: '/bookings',
    act: async (p, s) => {
      if (s.name === 'phone') await p.getByRole('navigation').getByRole('button').last().click();
      else await p.locator('header').getByRole('button').last().click();
    },
  },
  { name: 'tabs-chips', path: `/schedules?date=${date}&direction=WToJ` },
  {
    name: 'dialogs',
    path: `/bookings/${booking(1)}`,
    act: p => p.getByTestId('cancel-booking').first().click(),
  },
  { name: 'empty', path: '/passengers?search=zzzzzz' },
  { name: 'error', path: `/bookings/${booking(999)}` },
  { name: 'not-found', path: '/this-page-does-not-exist' },
  { name: 'list-rows', path: '/transactions' },
  { name: 'list-rows-bookings', path: '/bookings', full: true },
  { name: 'booking-detail', path: `/bookings/${booking(2)}`, full: true },
  { name: 'checkout', path: `/bookings/purchase?${flow}`, full: true },
  { name: 'checkout-bar', path: `/bookings/purchase?${flow}` },
  { name: 'payment-methods', path: '/payment-methods', full: true },
  { name: 'profile', path: '/profile', full: true },
];

const ADMIN: Shot[] = [
  { name: 'admin-users', path: '/users' },
  { name: 'admin-costs', path: '/costs' },
  { name: 'admin-pnl', path: '/pnl?from=01-11-2026&to=30-11-2026' },
  {
    name: 'toast',
    path: '/costs',
    act: async p => {
      await policyToggle(p).click();
      await expect(p.locator('[data-sonner-toast]').first()).toBeVisible();
    },
    // the toggle flips the first cost policy in the mock: flip it back
    restore: async p => {
      const toggle = policyToggle(p);
      const before = await toggle.getAttribute('aria-checked');
      await expect(toggle).toBeEnabled();
      await toggle.click();
      await expect(toggle).not.toHaveAttribute('aria-checked', before ?? '');
    },
  },
];

test(`mobbin audit screens (${admin ? 'admin' : 'customer'})`, async ({ page }) => {
  test.setTimeout(900_000);
  await mkdir(DIR, { recursive: true });
  await page.addInitScript(() => {
    Object.assign(window, { Airwallex: { init() {}, redirectToCheckout() {} } });
  });
  const problems: string[] = [];
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const shot of (admin ? ADMIN : CUSTOMER).filter(x => !only || only.includes(x.name))) {
      try {
        await page.goto(shot.path);
        await expect(page.locator('main, body').first()).toBeVisible();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        if (shot.full) {
          await loadLazy(page);
          // fixed bottom bars (tab bar, checkout total) would be stamped mid-page in a full-page shot
          if (s.name === 'phone') await page.addStyleTag({ content: '.fixed.bottom-0 { display: none !important; }' });
        }
        // let React hydrate before clicking
        await page.waitForTimeout(600);
        if (shot.act) await shot.act(page, s);
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `${DIR}/${shot.name}-${s.name}.png`,
          fullPage: shot.full ?? false,
          animations: 'disabled',
        });
        if (shot.restore) await shot.restore(page);
      } catch (e) {
        problems.push(`${s.name} ${shot.name}: ${(e as Error).message.split('\n')[0]}`);
      }
    }
  }
  expect(problems).toEqual([]);
});
