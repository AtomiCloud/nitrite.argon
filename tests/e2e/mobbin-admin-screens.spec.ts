import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';

/**
 * Before / after screenshots for the admin-tables polish PR (docs/design/mobbin-audit.md §15 + the two bugs).
 * Desktop 1440x1000 and phone 390x844. `MOBBIN_PHASE` is `before` (clean main) or `after`.
 *   MOBBIN_ADMIN_SHOTS=1 MOBBIN_PHASE=after pnpm exec playwright test --project=screens tests/e2e/mobbin-admin-screens.spec.ts
 *   MOBBIN_ADMIN_SHOTS=1 MOBBIN_PHASE=after AUTH_MOCK_ROLES=admin,owner pnpm exec playwright test --project=screens tests/e2e/mobbin-admin-screens.spec.ts
 * The customer run shoots the one-result bookings list, the admin run the admin tables.
 * `MOBBIN_ONLY=a,b` retakes only those shots.
 */
test.skip(!process.env.MOBBIN_ADMIN_SHOTS, 'set MOBBIN_ADMIN_SHOTS=1');
const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
const admin = roles.includes('admin') && roles.includes('owner');
const phase = process.env.MOBBIN_PHASE === 'after' ? 'after' : 'before';
const only = process.env.MOBBIN_ONLY?.split(',');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/mobbin-admin';

type Size = { name: 'desktop' | 'phone'; width: number; height: number };
const sizes: Size[] = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
];

type Shot = {
  name: string;
  path: string;
  full?: boolean;
  /** scroll the window before the shot (sticky header) */
  scroll?: number;
  /** scroll this element into view (footer) */
  into?: string;
  act?: (page: Page, size: Size) => Promise<void>;
};

const CUSTOMER: Shot[] = [
  // one result: "1 results" + a pager with nowhere to go
  { name: 'one-result', path: '/bookings?status=RequireManualIntervention' },
];

const ADMIN: Shot[] = [
  { name: 'users', path: '/users' },
  { name: 'users-scrolled', path: '/users', scroll: 300 },
  { name: 'bookings-scrolled', path: '/bookings', scroll: 900 },
  { name: 'bookings-footer', path: '/bookings', into: '[data-testid=pagination]' },
  { name: 'pnl', path: '/pnl?from=01-11-2026&to=30-11-2026' },
  { name: 'costs', path: '/costs' },
  { name: 'fees', path: '/fees' },
  { name: 'discounts', path: '/discounts' },
  { name: 'partners', path: '/partners' },
  { name: 'invoices', path: '/partners/invoices' },
  // a search on: the filtered count (and Clear filters) in the footer
  { name: 'users-filtered', path: '/users?username=alice', into: '[data-testid=users-count]' },
  // keyboard focus on a linked row
  {
    name: 'users-focus',
    path: '/users',
    act: async p => {
      await p.getByLabel('Search by User ID').focus();
      await p.keyboard.press('Tab');
    },
  },
  // a partner picked and a custom range: the chips (and Reset) and the signed amounts
  {
    name: 'partners-selected',
    path: '/partners?selected=partner-1&from=11-2026&to=11-2026',
    into: 'section[aria-busy]',
  },
  // a failed tag: the error toast (with Retry in the after state). Last: the route stays on this page.
  {
    name: 'partners-error',
    path: '/partners?from=11-2026&to=11-2026',
    act: async p => {
      await p.route(/\/roles\/partner/, r =>
        r.request().method() === 'POST' ? r.fulfill({ status: 500, body: '{}' }) : r.fallback(),
      );
      await p.getByRole('button', { name: 'Tag as partner seaside', exact: true }).click();
      await expect(p.locator('[data-sonner-toast]').first()).toBeVisible();
    },
  },
];

test(`mobbin admin screens ${phase} (${admin ? 'admin' : 'customer'})`, async ({ page }) => {
  test.setTimeout(900_000);
  await mkdir(DIR, { recursive: true });
  const problems: string[] = [];
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const shot of (admin ? ADMIN : CUSTOMER).filter(x => !only || only.includes(x.name))) {
      try {
        await page.goto(shot.path);
        await expect(page.locator('main, body').first()).toBeVisible();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await page.waitForTimeout(700);
        if (shot.into) await page.locator(shot.into).first().scrollIntoViewIfNeeded();
        if (shot.scroll) await page.evaluate(y => window.scrollTo(0, y), shot.scroll);
        if (shot.act) await shot.act(page, s);
        await page.waitForTimeout(400);
        await page.screenshot({
          path: `${DIR}/${shot.name}-${phase}-${s.name}.png`,
          fullPage: shot.full ?? false,
          animations: 'disabled',
        });
      } catch (e) {
        problems.push(`${s.name} ${shot.name}: ${(e as Error).message.split('\n')[0]}`);
      }
    }
  }
  expect(problems).toEqual([]);
});
