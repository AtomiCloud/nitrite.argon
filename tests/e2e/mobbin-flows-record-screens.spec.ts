import { type Browser, type Page } from '@playwright/test';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Screen recordings of the customer-flow micro-interactions (docs/screens/mobbin-flows/<change>/<clip>.webm), Playwright
 * recordVideo at phone size, motion ON (the default e2e context turns it off).
 *   MOBBIN_RECORD=1 pnpm exec playwright test --project=screens tests/e2e/mobbin-flows-record-screens.spec.ts
 */
test.skip(!process.env.MOBBIN_RECORD, 'set MOBBIN_RECORD=1');
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const OUT = 'docs/screens/mobbin-flows';
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const checkout = `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;
const PHONE = { width: 390, height: 844 };

async function record(
  browser: Browser,
  baseURL: string,
  topic: string,
  clip: string,
  act: (page: Page) => Promise<void>,
  context: { clipboard?: boolean } = {},
) {
  const dir = `test-results/flows-video-${topic}-${clip}`;
  await rm(dir, { recursive: true, force: true });
  await mkdir(`${OUT}/${topic}`, { recursive: true });
  const ctx = await browser.newContext({
    baseURL,
    viewport: PHONE,
    reducedMotion: 'no-preference',
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
    permissions: context.clipboard ? ['clipboard-read', 'clipboard-write'] : [],
    recordVideo: { dir, size: PHONE },
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    Object.assign(window, { Airwallex: { init() {}, redirectToCheckout() {} } });
  });
  await act(page);
  await ctx.close();
  const [file] = await readdir(dir);
  await rename(`${dir}/${file}`, `${OUT}/${topic}/${clip}.webm`);
}

test('record the customer-flow micro-interactions', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const url = baseURL!;

  await record(browser, url, 'checkout-sheet', 'open-close', async page => {
    await page.goto(checkout);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(1200);
    await page.getByTestId('price-summary-trigger').click();
    await page.waitForTimeout(1800);
    await page.getByRole('button', { name: 'Close' }).click();
    await page.waitForTimeout(1000);
  });

  await record(browser, url, 'payment-chips', 'select-method', async page => {
    await page.goto(checkout);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page
      .getByTestId('pay-method')
      .scrollIntoViewIfNeeded()
      .catch(() => undefined);
    await page.waitForTimeout(1200);
    await page.getByTestId('method-wallet').click();
    await page.waitForTimeout(1600);
    await page.getByTestId('method-card').click();
    await page.waitForTimeout(1400);
  });

  await record(browser, url, 'booking-status', 'queue-refresh', async page => {
    await page.goto(`/bookings/${booking(2)}`);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.getByTestId('queue-position').scrollIntoViewIfNeeded();
    await page.waitForTimeout(6500);
    await page.getByRole('button', { name: 'Refresh queue position' }).click();
    await page.waitForTimeout(2000);
  });

  await record(browser, url, 'checkout-fields', 'valid-check', async page => {
    await page.goto(checkout);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(800);
    await page.getByLabel('Full Name').pressSequentially('TAN AH KOW', { delay: 70 });
    await page.getByLabel('Passport Number').pressSequentially('K1234567A', { delay: 70 });
    await page.waitForTimeout(1500);
  });
});
