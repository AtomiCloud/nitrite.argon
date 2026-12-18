import { expect, type Browser, type Page } from '@playwright/test';
import { mkdir, rm } from 'node:fs/promises';
import { test } from './coverage';
import { appAlert, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Evidence for the full-screen card loading state (docs/screens/card-loading/): screenshots of the three moments
 * (opening the card page, saving on the return page, failure restored) on the manage-card page and in checkout,
 * phone + desktop, and a screen recording of each flow (after only).
 *   CARD_LOADING_CAPTURE=before|after pnpm exec playwright test --project=screens tests/e2e/card-loading.screens.spec.ts
 */
const TAG = process.env.CARD_LOADING_CAPTURE;
test.skip(!TAG, 'set CARD_LOADING_CAPTURE=before|after');
// the loading state is meant to be seen moving: record with motion on
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const OUT = 'docs/screens/card-loading';
const SIZES = {
  desktop: { width: 1440, height: 1000 },
  phone: { width: 390, height: 844 },
} as const;
const CARD_ONLY = { walletTopUp: false, walletWithdrawal: false, walletPurchase: false };
const checkoutUrl = `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

const reset = (page: Page, body: object) => page.request.post(`${ZINC_URL}/__mock/cards/reset`, { data: body });
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png`, animations: 'disabled' });

type Flow = { id: 'cards' | 'checkout'; open: string; add: (page: Page) => Promise<void> };
const FLOWS: Flow[] = [
  {
    id: 'cards',
    open: '/payment-methods',
    add: page => page.getByRole('button', { name: 'Add a card' }).click(),
  },
  { id: 'checkout', open: checkoutUrl, add: page => page.getByTestId('checkout-add-card').click() },
];

async function run(browser: Browser, baseURL: string, flow: Flow, size: keyof typeof SIZES) {
  const video = TAG === 'after';
  const context = await browser.newContext({
    baseURL,
    viewport: SIZES[size],
    deviceScaleFactor: size === 'phone' ? 2 : 1,
    isMobile: size === 'phone',
    hasTouch: size === 'phone',
    reducedMotion: 'no-preference',
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
    ...(video ? { recordVideo: { dir: `test-results/card-loading-${flow.id}-${size}`, size: SIZES[size] } } : {}),
  });
  const page = await context.newPage();
  const name = (what: string) => (flow.id === 'cards' ? `${what}-${size}` : `checkout-${what}-${size}`);
  const features = flow.id === 'checkout' ? CARD_ONLY : {};

  // 1. press "Add a card": zinc answers slowly, so the opening state stays up long enough to see it
  await reset(page, { card: null, features, setupDelayMs: 3500, completeDelayMs: 3500 });
  await page.goto(flow.open);
  await page.waitForTimeout(800);
  await flow.add(page);
  await page.waitForTimeout(900);
  await shot(page, name(TAG!));
  await expect(page.getByTestId('fake-card-form')).toBeVisible({ timeout: 10_000 });

  // 2. save: back on the return page while "complete" runs
  await page.getByTestId('save-card').click();
  await page.waitForTimeout(1200);
  await shot(page, name(`${TAG}-return`));
  await expect(page.getByTestId('card-return')).toHaveAttribute('data-state', 'saved', { timeout: 15_000 });
  await page.waitForTimeout(800);

  // 3. the redirect fails: the page comes back with the error and a way to try again
  await reset(page, { card: null, features, setupDelayMs: 1500, setupFail: { status: 500 } });
  await page.goto(flow.open);
  await page.waitForTimeout(800);
  await flow.add(page);
  await page.waitForTimeout(700);
  await shot(page, name(`${TAG}-failing`));
  await expect(appAlert(page).filter({ hasText: /./ }).first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(900);
  await shot(page, name(`${TAG}-failed`));

  await context.close();
  if (video) await page.video()?.saveAs(`${OUT}/video-${flow.id}-${size}.webm`);
  await rm(`test-results/card-loading-${flow.id}-${size}`, { recursive: true, force: true });
}

for (const flow of FLOWS) {
  for (const size of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
    test(`${TAG}: ${flow.id} ${size}`, async ({ browser, baseURL }) => {
      test.setTimeout(120_000);
      await mkdir(OUT, { recursive: true });
      await run(browser, baseURL!, flow, size);
    });
  }
}
