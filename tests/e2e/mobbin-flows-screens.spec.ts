import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { loadLazy, sgtDate } from './helpers';

/**
 * Before/after screenshots for the Mobbin "customer flows" PR (docs/screens/mobbin-flows/<change>/<phase>-<size>.png).
 *   MOBBIN_FLOWS=before pnpm exec playwright test --project=screens tests/e2e/mobbin-flows-screens.spec.ts
 *   MOBBIN_FLOWS=after  pnpm exec playwright test --project=screens tests/e2e/mobbin-flows-screens.spec.ts
 * Desktop 1440x1000, phone 390x844. `MOBBIN_ONLY=a,b` retakes only those shots.
 */
const phase = process.env.MOBBIN_FLOWS;
test.skip(!phase, 'set MOBBIN_FLOWS=before|after');
const only = process.env.MOBBIN_ONLY?.split(',');
test.use({ actionTimeout: 15_000 });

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
  full?: boolean;
  /** shot only taken in the "after" phase (the thing does not exist before) */
  afterOnly?: boolean;
  /** only this viewport */
  size?: Size['name'];
  act?: (page: Page, size: Size) => Promise<void>;
};

const SHOTS: Shot[] = [
  { name: 'booking-status', path: `/bookings/${booking(2)}`, full: true },
  { name: 'booking-ticket', path: `/bookings/${booking(4)}`, full: true },
  { name: 'booking-rows', path: '/bookings', full: true },
  { name: 'checkout', path: `/bookings/purchase?${flow}`, full: true },
  { name: 'checkout-bar', path: `/bookings/purchase?${flow}` },
  {
    name: 'checkout-sheet',
    path: `/bookings/purchase?${flow}`,
    size: 'phone',
    afterOnly: true,
    act: p => p.getByTestId('price-summary-trigger').click(),
  },
  { name: 'payment-methods', path: '/payment-methods', full: true },
  { name: 'transactions', path: '/transactions' },
  { name: 'profile', path: '/profile', full: true },
  { name: 'schedules-chips', path: `/schedules?date=${date}&direction=WToJ`, size: 'phone' },
  { name: 'cancel-dialog', path: `/bookings/${booking(1)}`, act: p => p.getByTestId('cancel-booking').first().click() },
  { name: 'delete-passenger', path: '/passengers', act: p => p.getByTestId('delete-passenger').first().click() },
  { name: 'passenger-form', path: '/passengers', act: p => p.getByTestId('create-passenger').first().click() },
];

test(`mobbin flows screens (${phase})`, async ({ page }) => {
  test.setTimeout(900_000);
  await page.addInitScript(() => {
    Object.assign(window, { Airwallex: { init() {}, redirectToCheckout() {} } });
  });
  const problems: string[] = [];
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const shot of SHOTS.filter(x => (!only || only.includes(x.name)) && (!x.size || x.size === s.name))) {
      if (shot.afterOnly && phase !== 'after') continue;
      try {
        const dir = `docs/screens/mobbin-flows/${shot.name}`;
        await mkdir(dir, { recursive: true });
        await page.goto(shot.path);
        await expect(page.locator('main, body').first()).toBeVisible();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        if (shot.full) {
          await loadLazy(page);
          // fixed bottom bars would be stamped mid-page in a full-page shot
          if (s.name === 'phone') await page.addStyleTag({ content: '.fixed.bottom-0 { display: none !important; }' });
        }
        await page.waitForTimeout(600);
        if (shot.act) await shot.act(page, s);
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `${dir}/${phase}-${s.name}.png`,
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
