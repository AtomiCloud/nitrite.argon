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
  // pages whose header has an action: it now sits beside the title on a phone when it fits
  { name: 'passengers', path: '/passengers' },
  { name: 'withdrawals', path: '/withdrawals' },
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
