import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The SnatcherSeal loader (src/components/brand/brand-loader.tsx) replaces every generic spinner, and the controls
 * that leave the page (sign-in, the landing CTA, sign-out) show it from the press until the next page takes over.
 * The owner: "when pressing sign-in, it SHOULD show spinner too. dont make the pointer spin".
 */

/** What a control looked like the moment it went busy (recorded in the page; see `watchBusy`). */
interface BusySnapshot {
  /** ms from the press to the busy state */
  after: number;
  loaderVisible: boolean;
  /** the loader's rendered size, px */
  loaderSize: number;
  width: number;
  idleWidth: number;
  opacity: string;
  /** every element on the page asking for a busy pointer (progress / wait); must be none */
  busyPointers: number;
}

const SNAPSHOT_SLOT = 'e2e-busy-snapshot';

/**
 * A control that leaves the page is busy only for as long as the old page lives, and Playwright cannot query a page
 * while its navigation is in flight. So the page records the control's state the moment it turns `aria-busy` into
 * sessionStorage (which outlives a same-origin navigation), and the test reads it once the next page has loaded.
 */
async function watchBusy(target: Locator) {
  await target.evaluate((el, key) => {
    sessionStorage.removeItem(key);
    const idleWidth = el.getBoundingClientRect().width;
    let pressed = 0;
    el.addEventListener('click', () => (pressed = performance.now()), { capture: true });
    const mo = new MutationObserver(() => {
      if (el.getAttribute('aria-busy') !== 'true') return;
      mo.disconnect();
      const after = performance.now() - pressed;
      // read it at the next frame, as the user sees it (the reduced-motion catch-all gives every property a 0.01ms
      // transition, so the very instant of the switch still reads the old visibility)
      requestAnimationFrame(() => requestAnimationFrame(() => record(after)));
    });
    const record = (after: number) => {
      const loader = el.querySelector('[data-slot=button-busy] [data-brand-loader]');
      const box = loader?.getBoundingClientRect();
      const layer = loader?.closest('[data-slot=button-busy]');
      const snap = {
        after,
        loaderVisible: !!box && box.width > 0 && !!layer && getComputedStyle(layer).visibility === 'visible',
        loaderSize: box ? Math.round(box.width) : 0,
        width: el.getBoundingClientRect().width,
        idleWidth,
        opacity: getComputedStyle(el).opacity,
        busyPointers: [...document.querySelectorAll('*')].filter(n =>
          /^(progress|wait)$/.test(getComputedStyle(n).cursor),
        ).length,
      };
      sessionStorage.setItem(key, JSON.stringify(snap));
    };
    mo.observe(el, { attributes: true, attributeFilter: ['aria-busy'] });
  }, SNAPSHOT_SLOT);
}

async function busySnapshot(page: Page): Promise<BusySnapshot> {
  const raw = await page.evaluate(key => sessionStorage.getItem(key), SNAPSHOT_SLOT);
  expect(raw, 'the control never went busy before the page left').not.toBeNull();
  return JSON.parse(raw!) as BusySnapshot;
}

/** Hold the navigation to `pattern` for `ms`, so a busy state has time to show before the page leaves. */
async function holdNavigation(page: Page, pattern: RegExp, ms: number) {
  await page.route(pattern, async route => {
    await new Promise(r => setTimeout(r, ms));
    await route.continue();
  });
}

/** The press answered at once with the brand loader, kept its size and colour, and no pointer went busy. */
function expectAnsweredAtOnce(snap: BusySnapshot) {
  expect(snap.after).toBeLessThan(100);
  expect(snap.loaderVisible).toBe(true);
  expect(snap.loaderSize).toBeGreaterThanOrEqual(14); // readable: 14-24px, an icon's size
  expect(snap.loaderSize).toBeLessThanOrEqual(24);
  expect(Math.abs(snap.width - snap.idleWidth)).toBeLessThan(1);
  expect(snap.opacity).toBe('1');
  expect(snap.busyPointers).toBe(0);
}

test.describe('the brand loader', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ui-gallery');
    await expect(page.getByRole('heading', { name: 'UI gallery' })).toBeVisible();
  });

  test('a busy button shows the ball-on-the-sea loader, never a spinning ring', async ({ page }) => {
    // Arrange
    const save = page.getByTestId('g-load');
    // Act
    await save.click();
    // Assert
    const loader = save.locator('[data-slot=button-busy] [data-brand-loader="inline"]');
    await expect(loader).toBeVisible();
    await expect(loader).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.animate-spin')).toHaveCount(0);
    // readable inside a button: 16px, the same as the icon it stands in for
    const b = (await loader.boundingBox())!;
    expect(Math.round(b.width)).toBe(16);
    expect(Math.round(b.height)).toBe(16);
  });

  test('a loading toast carries the brand loader', async ({ page }) => {
    // Act
    await page.getByTestId('g-toast-loading').click();
    // Assert
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Snatching your ticket' });
    await expect(toast).toBeVisible();
    await expect(toast.locator('[data-brand-loader]')).toBeVisible();
  });

  test('pressing Sign in shows the loader in that button at once, and the pointer stays a pointer', async ({
    page,
  }) => {
    // Arrange: the hop to sign-in takes a while
    await holdNavigation(page, /\/sign-in\?/, 800);
    const signIn = page.getByTestId('g-sign-in');
    await watchBusy(signIn);
    // Act (mock auth: /sign-in returns to returnTo, a fresh load of the gallery)
    await signIn.click();
    await page.waitForURL(/\/ui-gallery$/);
    // Assert
    expectAnsweredAtOnce(await busySnapshot(page));
    await expect(page.getByTestId('g-sign-in')).not.toHaveAttribute('aria-busy', 'true');
  });

  test('a list still loading shows the section-size loader with its words as a status', async ({ page }) => {
    const block = page.getByTestId('g-loaders').getByTestId('loader-block');
    await expect(block).toHaveAttribute('role', 'status');
    await expect(block).toContainText('Loading payments');
    await expect(block.locator('[data-brand-loader="section"]')).toBeVisible();
  });

  test('reduced motion: the loader is a still pose (nothing runs)', async ({ page }) => {
    // (the e2e config runs with prefers-reduced-motion: reduce)
    await page.getByTestId('g-load').click();
    const running = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(a => a.effect instanceof KeyframeEffect && a.effect.target?.closest('.brand-loader'))
          .filter(a => a.playState === 'running' && a.effect!.getComputedTiming().iterations !== 1).length,
    );
    expect(running).toBe(0);
  });

  test.describe('with motion on', () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });

    test('the ball bobs and the sea rolls; nothing rotates', async ({ page }) => {
      // Act
      await page.getByTestId('g-load').click();
      // Assert
      const names = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(a => a.effect instanceof KeyframeEffect && a.effect.target?.closest('[data-testid=g-load]'))
          .map(a => (a as CSSAnimation).animationName),
      );
      expect(names).toEqual(expect.arrayContaining(['loader-bob', 'loader-roll']));
      const frames = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(a => a.effect instanceof KeyframeEffect && a.effect.target?.closest('.brand-loader'))
          .flatMap(a => (a.effect as KeyframeEffect).getKeyframes().map(k => String(k.transform ?? ''))),
      );
      expect(frames.length).toBeGreaterThan(0);
      expect(frames.join(' ')).not.toMatch(/rotate/);
    });
  });
});

test('landing: pressing the final CTA (a full-page hop) shows the loader in it until the page leaves', async ({
  page,
}) => {
  // Arrange (signed out it goes through /sign-in; mock auth is always signed in, so here it hops to /schedules:
  // the same PendingLink either way)
  await page.goto('/');
  const cta = page.locator('section[aria-labelledby=cta-title] a');
  await expect(cta).toHaveAttribute('href', /^\/(schedules|sign-in\?)/);
  await holdNavigation(page, /\/(schedules|sign-in\?)/, 800);
  await cta.scrollIntoViewIfNeeded();
  await watchBusy(cta);
  // Act
  await cta.click();
  await page.waitForURL(url => url.pathname !== '/');
  // Assert
  expectAnsweredAtOnce(await busySnapshot(page));
});

test('sign-out: pressing Log out shows the loader in it until the page leaves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the same sheet opens from the tab bar on phones; desktop covers the button');
  // Arrange
  await page.goto('/profile');
  await page.getByTestId('account-menu').click();
  const logout = page.getByRole('dialog').getByRole('button', { name: 'Log out' });
  await expect(logout).toBeVisible();
  await holdNavigation(page, /\/sign-out$/, 800);
  await watchBusy(logout);
  // Act (mock auth: signing out lands on the home page)
  await logout.click();
  await page.waitForURL(url => url.pathname === '/');
  // Assert
  expectAnsweredAtOnce(await busySnapshot(page));
});
