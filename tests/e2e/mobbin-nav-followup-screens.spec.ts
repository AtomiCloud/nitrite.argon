import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * Before / after screenshots for the PR 51 follow-up (failed-cancel error, loading frames, Clear search).
 * Desktop 1440x1000 and phone 390x844 (the cancel error also at 390x500) → <out>/<topic>/<phase>-<size>.png
 *   FOLLOWUP_SHOTS=before|after [FOLLOWUP_OUT=docs/screens/mobbin-nav-followup]
 *   pnpm exec playwright test --project=screens tests/e2e/mobbin-nav-followup-screens.spec.ts
 */
const PHASE = process.env.FOLLOWUP_SHOTS;
test.skip(!PHASE, 'set FOLLOWUP_SHOTS=before|after');
test.use({ actionTimeout: 15_000 });

const OUT = process.env.FOLLOWUP_OUT ?? 'docs/screens/mobbin-nav-followup';
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sizes = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
];
const setDelay = (page: Page, ms: number, match = '', fail = 0) =>
  page.request.post(`${ZINC_URL}/__mock/delay`, { data: { ms, match, fail } });

async function shot(page: Page, topic: string, file: string) {
  const dir = path.join(OUT, topic);
  await mkdir(dir, { recursive: true });
  // the Next dev overlay badge is not part of the app: keep it out of the picture
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await page.screenshot({ path: path.join(dir, `${file}.png`) });
}

for (const size of sizes) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('failed cancellation', async ({ page }) => {
      await setDelay(page, 0, '/api/v1/Booking/cancel|/api/v1.0/Booking/cancel', 500);
      try {
        await page.goto(`/bookings/${booking(2)}`);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(500);
        const heights = size.name === 'phone' ? [844, 500] : [1000];
        for (const height of heights) {
          await page.setViewportSize({ width: size.width, height });
          await page.getByTestId('cancel-booking').click();
          const dialog = page.getByRole('dialog');
          await dialog.getByRole('button', { name: 'Still Cancel' }).click();
          await dialog.getByRole('textbox').fill('LIM MEI LING');
          await dialog.getByTestId('confirm-cancel').click();
          await page.waitForTimeout(900);
          await shot(page, 'cancel-error', `${PHASE}-${size.name}${height === 500 ? '-short' : ''}`);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(400);
          await page.reload();
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(400);
        }
      } finally {
        await setDelay(page, 0);
      }
    });

    for (const route of [
      { topic: 'loading-bookings', path: '/bookings', loaded: 'booking-list', delay: '/api/v1/Booking' },
      { topic: 'loading-passengers', path: '/passengers', loaded: 'passenger-list', delay: '/api/v1/Passenger' },
    ]) {
      test(route.topic, async ({ page }) => {
        await setDelay(page, 3000, route.delay);
        try {
          await page.goto(route.path, { waitUntil: 'commit' });
          await expect(page.getByTestId('row-skeleton')).toBeVisible();
          await page.waitForTimeout(500);
          await shot(page, route.topic, `${PHASE}-${size.name}`);
          await expect(page.getByTestId(route.loaded)).toBeVisible({ timeout: 15_000 });
          await page.waitForTimeout(500);
          if (PHASE === 'after') await shot(page, route.topic, `loaded-${size.name}`);
        } finally {
          await setDelay(page, 0);
        }
      });
    }

    test('clear search', async ({ page }) => {
      await page.goto('/passengers?search=zzzzzz');
      await expect(page.getByText('Nothing matches')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.getByRole('textbox', { name: 'Search', exact: true }).fill('qqqqqq');
      await page.getByRole('button', { name: 'Clear search' }).click();
      await page.waitForTimeout(900);
      await shot(page, 'clear-search', `${PHASE}-${size.name}`);
    });
  });
}
