import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { test } from './coverage';
import { sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Full-screen loading while a card is saved on the hosted page: from the press of "Add a card" (manage-card page AND
 * checkout) until the browser leaves, and again on the return page while the card is saved. Mock zinc holds the
 * answers back (`setupDelayMs` / `completeDelayMs`) so the state can be looked at; AIRWALLEX_ENV=fake stands in for Airwallex.
 */
const CARD_ONLY = { walletTopUp: false, walletWithdrawal: false, walletPurchase: false };
const checkoutUrl = `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

async function reset(request: APIRequestContext, body: object = {}) {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: body });
}
const setupCalls = async (page: Page) =>
  (
    (await (await page.request.get(`${ZINC_URL}/__mock/cards`)).json()) as { calls: { method: string; path: string }[] }
  ).calls.filter(c => c.method === 'POST' && c.path.endsWith('/Card/setup')).length;

test.beforeEach(async ({ page }, info) => {
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
});
test.afterAll(async ({ request }) => reset(request));

type Flow = { name: string; features: object; url: string; add: (page: Page) => Promise<void>; error: string };
const FLOWS: Flow[] = [
  {
    name: 'payment methods',
    features: {},
    url: '/payment-methods',
    add: page => page.getByTestId('no-card').getByRole('button').click(),
    error: 'card-error',
  },
  {
    name: 'checkout',
    features: CARD_ONLY,
    url: checkoutUrl,
    add: page => page.getByTestId('checkout-add-card').click(),
    error: 'checkout-card-error',
  },
];

const overlay = (page: Page) => page.getByTestId('card-loading');

for (const flow of FLOWS) {
  test.describe(flow.name, () => {
    test('the whole screen is the loading state the moment Add a card is pressed, and one double click makes ONE setup', async ({
      page,
    }) => {
      // arrange: zinc is slow, so the state can be looked at
      await reset(page.request, { card: null, features: flow.features, setupDelayMs: 2500 });
      await page.goto(flow.url);
      const add =
        flow.name === 'checkout'
          ? page.getByTestId('checkout-add-card')
          : page.getByTestId('no-card').getByRole('button');
      await add.waitFor();
      // act: a double click
      const started = Date.now();
      await add.dblclick();
      // assert: up at once (long before zinc answers), with the text, the seal and the Airwallex line
      await expect(overlay(page)).toBeVisible();
      expect(Date.now() - started).toBeLessThan(2000);
      await expect(overlay(page)).toHaveAttribute('data-kind', 'opening');
      await expect(overlay(page).getByTestId('card-loading-title')).toHaveText('Opening secure card page…');
      await expect(overlay(page)).toContainText('Secured by Airwallex');
      await expect(overlay(page).locator('.seal[data-mood="loading"]')).toBeVisible();
      // role and aria: a polite live region, busy, focus on it
      await expect(overlay(page)).toHaveAttribute('role', 'status');
      await expect(overlay(page)).toHaveAttribute('aria-live', 'polite');
      await expect(overlay(page)).toBeFocused();
      await expect(page.locator('#main')).toHaveAttribute('aria-busy', 'true');
      // covers the whole viewport, including the header / tab bar, and sits above everything
      const viewport = page.viewportSize()!;
      await expect
        .poll(() => overlay(page).boundingBox())
        .toMatchObject({ x: 0, y: 0, width: viewport.width, height: viewport.height });
      const covered = await page.evaluate(() => {
        const top = document.elementFromPoint(20, 20)?.closest('[data-testid="card-loading"]') != null;
        const bottom =
          document.elementFromPoint(innerWidth / 2, innerHeight - 10)?.closest('[data-testid="card-loading"]') != null;
        return top && bottom;
      });
      expect(covered).toBe(true);
      // the page behind is inert and cannot scroll
      expect(await page.evaluate(() => document.getElementById('main')!.closest('[inert]') !== null)).toBe(true);
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
      // the fake Airwallex stands in once zinc answers; the overlay then gives way to the test form
      await expect(page.getByTestId('fake-card-form')).toBeVisible({ timeout: 10_000 });
      await expect(overlay(page)).toHaveCount(0);
      expect(await setupCalls(page)).toBe(1);
    });

    test('when setup fails the page comes back: overlay gone, scroll, focus and inert restored, the error and a try again', async ({
      page,
    }) => {
      await reset(page.request, { card: null, features: flow.features, setupDelayMs: 600, setupFail: { status: 500 } });
      await page.goto(flow.url);
      await flow.add(page);
      await expect(overlay(page)).toBeVisible();
      // assert: restored
      await expect(overlay(page)).toHaveCount(0);
      await expect(page.getByTestId(flow.error)).toBeVisible();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
      expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(0);
      await expect(page.locator('#main')).not.toHaveAttribute('aria-busy', 'true');
      expect(await page.evaluate(() => document.activeElement?.closest('#main') != null)).toBe(true);
      // try again works (zinc recovered)
      await reset(page.request, { card: null, features: flow.features });
      await flow.add(page);
      await expect(page.getByTestId('fake-card-form')).toBeVisible();
      await expect(page.getByTestId(flow.error)).toHaveCount(0);
    });

    test('coming back from Airwallex (back / bfcache) restores the page, and a late answer does not reopen it', async ({
      page,
    }) => {
      await reset(page.request, { card: null, features: flow.features, setupDelayMs: 1500 });
      await page.goto(flow.url);
      await flow.add(page);
      await expect(overlay(page)).toBeVisible();
      // the browser shows the page again from its back/forward cache
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      await expect(overlay(page)).toHaveCount(0);
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
      await page.waitForTimeout(2200);
      await expect(page.getByTestId('fake-card-form')).toHaveCount(0);
      await expect(overlay(page)).toHaveCount(0);
      // and it can be tried again
      await reset(page.request, { card: null, features: flow.features });
      await flow.add(page);
      await expect(page.getByTestId('fake-card-form')).toBeVisible();
    });

    test('back on the return page the whole screen says "Saving your card…" until the result shows', async ({
      page,
    }) => {
      await reset(page.request, { card: null, features: flow.features, completeDelayMs: 6000 });
      await page.goto(flow.url);
      await flow.add(page);
      await page.getByTestId('save-card').click();
      // assert: the saving state covers the screen, then the result replaces it
      await expect(overlay(page)).toHaveAttribute('data-kind', 'saving');
      await expect(overlay(page).getByTestId('card-loading-title')).toHaveText('Saving your card…');
      await expect(overlay(page)).toContainText('Secured by Airwallex');
      await expect(page).toHaveURL(/\/payment-methods\?setup=/);
      await expect
        .poll(() => overlay(page).boundingBox())
        .toMatchObject({ x: 0, y: 0, width: page.viewportSize()!.width, height: page.viewportSize()!.height });
      await expect(page.getByTestId('card-return')).toHaveAttribute('data-state', 'saved', { timeout: 25_000 });
      await expect(overlay(page)).toHaveCount(0);
      expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(0);
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    });
  });
}

test('the return page ends in "try again" when the card could not be saved, with no overlay left behind', async ({
  page,
}) => {
  await reset(page.request, {
    card: null,
    completeDelayMs: 4000,
    refuse: { status: 400, code: 'consent_not_verified' },
  });
  await page.goto('/payment-methods');
  await page.getByTestId('no-card').getByRole('button').click();
  await page.getByTestId('save-card').click();
  await expect(overlay(page)).toHaveAttribute('data-kind', 'saving');
  await expect(page.getByTestId('card-return')).toHaveAttribute('data-state', 'failed', { timeout: 25_000 });
  await expect(overlay(page)).toHaveCount(0);
  await expect(page.getByTestId('card-return-retry')).toBeVisible();
});

test('reduced motion: the seal keeps a still pose and nothing runs', async ({ page }) => {
  // (the e2e config runs with prefers-reduced-motion: reduce)
  await reset(page.request, { card: null, setupDelayMs: 2500 });
  await page.goto('/payment-methods');
  await page.getByTestId('no-card').getByRole('button').click();
  await expect(overlay(page)).toBeVisible();
  await page.waitForTimeout(600);
  const running = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(a => a.effect instanceof KeyframeEffect && a.effect.target?.closest('[data-testid="card-loading"]'))
        .filter(a => a.playState === 'running' && a.effect!.getComputedTiming().iterations !== 1).length,
  );
  expect(running).toBe(0);
  expect(await overlay(page).locator('svg.animate-spin, .animate-spin').count()).toBe(0);
});

test.describe('translated', () => {
  for (const [locale, opening, saving, secured] of [
    ['ms', 'Membuka halaman kad yang selamat…', 'Menyimpan kad anda…', 'Dilindungi oleh Airwallex'],
    ['zh', '正在打开安全的银行卡页面…', '正在保存你的银行卡…', '由 Airwallex 提供安全保障'],
  ] as const) {
    test(`${locale}: both states are in the language, with no English`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
      await reset(page.request, { card: null, setupDelayMs: 1500, completeDelayMs: 6000 });
      await page.goto('/payment-methods');
      await page.getByTestId('no-card').getByRole('button').click();
      await expect(overlay(page).getByTestId('card-loading-title')).toHaveText(opening);
      await expect(overlay(page)).toContainText(secured);
      await expect(overlay(page)).not.toContainText('Opening');
      await expect(page.getByTestId('fake-card-form')).toBeVisible({ timeout: 10_000 });
      await page.getByTestId('save-card').click();
      await expect(overlay(page).getByTestId('card-loading-title')).toHaveText(saving);
      await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
    });
  }
});
