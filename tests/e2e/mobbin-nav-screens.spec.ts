import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * Before / after screenshots for the Mobbin "navigation and feedback" PR (docs/design/mobbin-audit.md families 4, 7, 8, 9).
 * Desktop 1440x1000 and phone 390x844 → docs/screens/mobbin-nav/<shot>/<phase>-<size>.png
 *   MBNAV_SHOTS=before pnpm exec playwright test --project=screens tests/e2e/mobbin-nav-screens.spec.ts
 *   MBNAV_SHOTS=after  AUTH_MOCK_ROLES=admin,owner ... (the admin run shoots the toasts)
 */
const PHASE = process.env.MBNAV_SHOTS;
test.skip(!PHASE, 'set MBNAV_SHOTS=before|after');
const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
const admin = roles.includes('admin') && roles.includes('owner');
const only = process.env.MBNAV_ONLY?.split(',');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/mobbin-nav';
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type Size = { name: 'desktop' | 'phone'; width: number; height: number };
const sizes: Size[] = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
];

type Shot = {
  name: string;
  path: string;
  /** before the page loads */
  setup?: (page: Page) => Promise<unknown>;
  act?: (page: Page, size: Size) => Promise<void>;
  restore?: (page: Page) => Promise<unknown>;
  /** full page instead of the first viewport */
  full?: boolean;
};

const setDelay = (page: Page, ms: number, match = '', fail = 0) =>
  page.request.post(`${ZINC_URL}/__mock/delay`, { data: { ms, match, fail } });

const policyToggle = (p: Page) => p.locator('[data-testid=policy-toggle]:visible').first();

const CUSTOMER: Shot[] = [
  { name: 'nav-bar', path: '/bookings' },
  {
    name: 'nav-account',
    path: '/bookings',
    act: async (p, s) => {
      if (s.name === 'phone') await p.getByRole('navigation').getByRole('button').last().click();
      else await p.locator('header').getByRole('button').last().click();
    },
  },
  { name: 'nav-landing', path: '/' },
  { name: 'dialog-cancel', path: `/bookings/${booking(1)}`, act: p => p.getByTestId('cancel-booking').first().click() },
  { name: 'dialog-form', path: '/passengers', act: p => p.getByTestId('create-passenger').first().click() },
  { name: 'empty', path: '/passengers?search=zzzzzz' },
  { name: 'error', path: `/bookings/${booking(999)}` },
  { name: 'not-found', path: '/this-page-does-not-exist' },
  {
    // the booking API answers 500: the page shows the problem state
    name: 'problem',
    path: `/bookings/${booking(1)}`,
    setup: p => setDelay(p, 0, '/api/v1/Booking', 500),
    restore: p => setDelay(p, 0),
  },
];

const ADMIN: Shot[] = [
  {
    name: 'toast',
    path: '/costs',
    act: async p => {
      await policyToggle(p).click();
      await expect(p.locator('[data-sonner-toast]').first()).toBeVisible();
    },
    restore: async p => {
      const toggle = policyToggle(p);
      const before = await toggle.getAttribute('aria-checked');
      await expect(toggle).toBeEnabled();
      await toggle.click();
      await expect(toggle).not.toHaveAttribute('aria-checked', before ?? '');
    },
  },
];

/** list pages are shot while their data is slow, so the route's loading.tsx shows */
const LOADING: { name: string; from: string; to: string; api: string }[] = [
  { name: 'loading-bookings', from: '/passengers', to: '/bookings', api: '/api/v1/Booking' },
  { name: 'loading-passengers', from: '/bookings', to: '/passengers', api: '/api/v1/Passenger' },
];

test(`mobbin nav screens ${PHASE} (${admin ? 'admin' : 'customer'})`, async ({ page }) => {
  test.setTimeout(600_000);
  const problems: string[] = [];
  const shoot = async (shot: string, s: Size, full = false) => {
    await mkdir(`${DIR}/${shot}`, { recursive: true });
    await page.screenshot({ path: `${DIR}/${shot}/${PHASE}-${s.name}.png`, fullPage: full, animations: 'disabled' });
  };
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const shot of (admin ? ADMIN : CUSTOMER).filter(x => !only || only.includes(x.name))) {
      try {
        await shot.setup?.(page);
        await page.goto(shot.path);
        await expect(page.locator('main, body').first()).toBeVisible();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await page.waitForTimeout(600);
        if (shot.act) await shot.act(page, s);
        await page.waitForTimeout(500);
        await shoot(shot.name, s, shot.full);
        if (shot.restore) await shot.restore(page);
      } catch (e) {
        problems.push(`${s.name} ${shot.name}: ${(e as Error).message.split('\n')[0]}`);
      }
    }
    if (!admin) {
      for (const l of LOADING.filter(x => !only || only.includes(x.name))) {
        try {
          await page.goto(l.from);
          await page.waitForLoadState('networkidle').catch(() => undefined);
          await page.waitForTimeout(600);
          await setDelay(page, 6000, l.api);
          // the shell streams first: the route's loading.tsx shows while the data is slow
          await page.goto(l.to, { waitUntil: 'commit' });
          await page.waitForTimeout(1200);
          await shoot(l.name, s);
        } catch (e) {
          problems.push(`${s.name} ${l.name}: ${(e as Error).message.split('\n')[0]}`);
        } finally {
          await setDelay(page, 0);
        }
      }
    }
  }
  expect(problems).toEqual([]);
});
