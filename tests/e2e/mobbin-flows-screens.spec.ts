import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { loadLazy, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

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
  /** mock state to set before the page loads (and to undo after) */
  setup?: (page: Page) => Promise<void>;
  teardown?: (page: Page) => Promise<void>;
  /** keep only the top N px of the shot */
  clipH?: number;
  /** headless Chrome here has no CJK font: borrow one for the language toggle */
  cjk?: boolean;
};

const post = (page: Page, path: string, data: object) => page.request.post(`${ZINC_URL}${path}`, { data });
const setBalance = async (page: Page, balance: number) => {
  await post(page, '/__mock/purchase/reset', { balance });
  await post(page, '/__money/reset', { balance });
};
const bothWays = (page: Page) => post(page, '/__mock/cards/reset', {});
/** the status pill row on /bookings, scrolled to its far end */
const pillsToEnd = (p: Page) =>
  p.getByRole('group', { name: /status/i }).evaluate(el => {
    el.scrollLeft = el.scrollWidth;
  });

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
  { name: 'profile', path: '/profile', full: true, cjk: true },
  {
    name: 'checkout-short-wallet',
    path: `/bookings/purchase?${flow}`,
    size: 'phone',
    clipH: 1760,
    full: true,
    setup: async p => {
      await bothWays(p);
      await setBalance(p, 8.5);
    },
    teardown: p => setBalance(p, 48.5),
  },
  {
    name: 'card-remove',
    path: '/payment-methods',
    act: p => p.getByRole('button', { name: 'Remove card' }).click(),
  },
  {
    name: 'card-expiring',
    path: '/payment-methods',
    setup: p => {
      const now = new Date();
      return post(p, '/__mock/cards/reset', {
        card: { expMonth: now.getMonth() + 1, expYear: now.getFullYear() },
      }).then(() => undefined);
    },
    teardown: p => post(p, '/__mock/cards/reset', {}).then(() => undefined),
  },
  { name: 'status-fade', path: '/bookings', size: 'phone', clipH: 330 },
  { name: 'status-fade-end', path: '/bookings', size: 'phone', clipH: 330, act: pillsToEnd },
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
        await shot.setup?.(page);
        await page.goto(shot.path);
        await expect(page.locator('main, body').first()).toBeVisible();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        if (shot.full) {
          await loadLazy(page);
          // fixed bottom bars would be stamped mid-page in a full-page shot
          if (s.name === 'phone') await page.addStyleTag({ content: '.fixed.bottom-0 { display: none !important; }' });
        }
        await page.waitForTimeout(600);
        if (shot.cjk)
          await page
            .addStyleTag({
              url: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@500&text=%E4%B8%AD%E6%96%87',
            })
            .then(() => page.addStyleTag({ content: "[lang=zh]{font-family:'Noto Sans SC',sans-serif !important}" }))
            .then(() => page.evaluate(() => document.fonts.ready))
            .catch(() => undefined);
        if (shot.act) await shot.act(page, s);
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `${dir}/${phase}-${s.name}.png`,
          fullPage: shot.full ?? false,
          animations: 'disabled',
          ...(shot.clipH ? { clip: { x: 0, y: 0, width: s.width, height: shot.clipH } } : {}),
        });
        await shot.teardown?.(page);
      } catch (e) {
        problems.push(`${s.name} ${shot.name}: ${(e as Error).message.split('\n')[0]}`);
      }
    }
  }
  expect(problems).toEqual([]);
});
