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
const RETURNED = 'You came back before the card was saved. Press Add a card to try again.';
const SDK_ERROR = 'We couldn’t open the secure card page. Check your connection and try again.';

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
      // role and aria: a modal dialog named by its visible title and holding focus; a mounted, NON-busy polite status
      // that gets filled; aria-busy only on the background main
      await expect(overlay(page)).toHaveAttribute('role', 'dialog');
      await expect(overlay(page)).toHaveAttribute('aria-modal', 'true');
      await expect(overlay(page)).not.toHaveAttribute('aria-busy');
      await expect(overlay(page)).toBeFocused();
      await expect(page.getByRole('dialog', { name: 'Opening secure card page…' })).toBeVisible();
      const status = overlay(page).getByTestId('card-loading-status');
      await expect(status).toHaveAttribute('role', 'status');
      await expect(status).toHaveAttribute('aria-live', 'polite');
      await expect(status).not.toHaveAttribute('aria-busy');
      await expect(status).toHaveText('Opening secure card page…');
      await expect(page.locator('#main')).toHaveAttribute('aria-busy', 'true');
      expect(await page.locator('[aria-busy="true"]').count()).toBe(1);
      // double click: the title is not selectable, so the second click leaves the loading state intact
      expect(
        await overlay(page)
          .getByTestId('card-loading-title')
          .evaluate(el => getComputedStyle(el).userSelect),
      ).toBe('none');
      expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('');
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
      // the customer is told nothing was saved, next to the Add a card control (not a silent return to idle)
      await expect(page.getByTestId(flow.error)).toHaveText(RETURNED);
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
      await page.waitForTimeout(2200);
      await expect(page.getByTestId('fake-card-form')).toHaveCount(0);
      await expect(overlay(page)).toHaveCount(0);
      // and it can be tried again: the message clears and the test form opens
      await reset(page.request, { card: null, features: flow.features });
      await flow.add(page);
      await expect(page.getByTestId('fake-card-form')).toBeVisible();
      await expect(page.getByTestId(flow.error)).toHaveCount(0);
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

/** Hosted mode (env=demo) with a stub SDK whose hand-over returns without navigating (dev-only /ui-gallery/card-hosted). */
test.describe('hosted hand-over that never leaves the page', () => {
  const stubUrl = '/ui-gallery/card-hosted';
  const add = (page: Page) => page.getByTestId('no-card').getByRole('button');
  const requests = (page: Page) => page.evaluate(() => window.__hostedRequests?.length ?? 0);
  async function pressAndWaitForRedirected(page: Page) {
    await reset(page.request, { card: null });
    await page.clock.install();
    await page.goto(stubUrl);
    await add(page).click();
    // the stub SDK was handed the request, and the page stays on the full-screen opening state (it never left)
    await expect.poll(() => requests(page)).toBe(1);
    await expect(overlay(page)).toHaveAttribute('data-kind', 'opening');
  }
  async function expectRestored(page: Page, message: string) {
    await expect(overlay(page)).toHaveCount(0);
    await expect(page.getByTestId('card-error')).toHaveText(message);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(0);
    await expect(page.locator('#main')).not.toHaveAttribute('aria-busy', 'true');
    expect(await page.evaluate(() => document.activeElement?.closest('#main') != null)).toBe(true);
    // the page is usable again: scrolls, and Add a card is pressable
    await expect(add(page)).toBeEnabled();
  }
  async function retryOpensAgain(page: Page) {
    await add(page).click();
    await expect.poll(() => requests(page)).toBe(2);
    await expect(overlay(page)).toHaveAttribute('data-kind', 'opening');
    await expect(page.getByTestId('card-error')).toHaveCount(0);
  }

  test('after 30 s the watchdog gives the page back: overlay gone, error shown, scroll/focus/inert restored, retry works', async ({
    page,
  }) => {
    // arrange: the hand-over went out and nothing navigated
    await pressAndWaitForRedirected(page);
    // act: the redirect patience runs out
    await page.clock.fastForward(31_000);
    // assert
    await expectRestored(page, SDK_ERROR);
    await retryOpensAgain(page);
  });

  test('coming back from the back/forward cache while redirected shows the recovery error and retry works', async ({
    page,
  }) => {
    // arrange
    await pressAndWaitForRedirected(page);
    // act: the browser shows the page again from its cache
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    // assert
    await expectRestored(page, RETURNED);
    await retryOpensAgain(page);
  });
});

/** Scripts blocked = the server render only (what the customer sees before hydration), with motion ON. */
test.describe('saving screen before hydration', () => {
  test('covers the whole viewport (header and tab bar not hittable) even with motion on and no client script', async ({
    page,
  }) => {
    // arrange: no client scripts, so there is no portal and no effect: only the server HTML
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, route => route.abort());
    await reset(page.request, { card: null, completeDelayMs: 6000 });
    // act
    await page.goto('/payment-methods?setup=pre-hydration', { waitUntil: 'domcontentloaded' });
    await expect(overlay(page)).toHaveAttribute('data-kind', 'saving');
    // assert: the overlay is the viewport, and every edge point (header, tab bar, gutters) hits it
    const viewport = page.viewportSize()!;
    await expect
      .poll(() => overlay(page).boundingBox())
      .toMatchObject({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    const misses = await page.evaluate(() => {
      const w = innerWidth;
      const h = innerHeight;
      const points: [number, number][] = [
        [2, 2],
        [w - 3, 2],
        [2, h - 3],
        [w - 3, h - 3],
        [w / 2, 30],
        [w / 2, h - 30],
        [30, h / 2],
        [w - 30, h / 2],
      ];
      return points.filter(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('[data-testid="card-loading"]') == null,
      );
    });
    expect(misses).toEqual([]);
    // and it does not sit inside the animated page container
    expect(await overlay(page).evaluate(el => el.closest('.page-enter') === null)).toBe(true);
  });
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
