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
  /** says it is not pressable right after the press (`aria-disabled` on a link, `disabled` on a button) */
  ariaDisabled: boolean;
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
      // recorded at once, in the same task as the switch: a later frame may never come before the old page goes
      // (the busy/idle layers never transition, so the switch is already on screen here)
      record(performance.now() - pressed);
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
        ariaDisabled: el.getAttribute('aria-disabled') === 'true' || (el as HTMLButtonElement).disabled === true,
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
  // the doctrine is ~100ms; the bound is looser so a busy CI runner cannot flake it
  expect(snap.after).toBeLessThan(300);
  expect(snap.ariaDisabled).toBe(true);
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
    await holdNavigation(page, /\/sign-in\?/, 1500);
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

test.describe('signed out (zinc no longer accepts the session, so the header offers Sign in)', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-anon-brand-loader', url: baseURL! }]);
  });

  test('header: pressing Sign in shows the loader in it at once, until the page leaves; a double press hops once', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/terms'); // a public page (a signed-in page would send a signed-out viewer to sign-in)
    const signIn = page.getByTestId('header-sign-in');
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute('href', '/sign-in');
    await holdNavigation(page, /\/sign-in$/, 1500);
    const hops: string[] = [];
    page.on('request', r => {
      if (r.isNavigationRequest() && new URL(r.url()).pathname === '/sign-in') hops.push(r.url());
    });
    await watchBusy(signIn);
    // Act: a nervous double press (mock auth: /sign-in returns to the home page)
    const left = page.waitForEvent('framenavigated', f => f === page.mainFrame());
    await signIn.dblclick();
    await left;
    await page.waitForLoadState('load');
    // Assert
    expectAnsweredAtOnce(await busySnapshot(page));
    expect(hops).toHaveLength(1);
  });

  test('header: a new-tab click on Sign in leaves this tab alone', async ({ page, isMobile }) => {
    test.skip(isMobile, 'no modifier keys on a phone');
    // Arrange
    await page.goto('/terms'); // a public page (a signed-in page would send a signed-out viewer to sign-in)
    const signIn = page.getByTestId('header-sign-in');
    await expect(signIn).toBeVisible();
    // Act
    const opened = page.context().waitForEvent('page');
    await signIn.click({ modifiers: ['ControlOrMeta'] });
    const tab = await opened;
    // Assert
    await expect(signIn).not.toHaveAttribute('aria-busy', 'true');
    await expect(signIn.locator('[data-slot=button-busy]')).toHaveClass(/invisible/);
    await tab.close();
  });

  test('landing: pressing the final CTA goes through sign-in with the loader in it', async ({ page }) => {
    // Arrange
    await page.goto('/');
    const cta = page.locator('section[aria-labelledby=cta-title] a');
    await expect(cta).toHaveAttribute('href', /^\/sign-in\?/);
    await holdNavigation(page, /\/sign-in\?/, 1500);
    await cta.scrollIntoViewIfNeeded();
    await watchBusy(cta);
    // Act
    await cta.click();
    await page.waitForURL(url => url.pathname !== '/');
    // Assert
    expectAnsweredAtOnce(await busySnapshot(page));
  });
});

test('sign-out: pressing Log out shows the loader in it until the page leaves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the same sheet opens from the tab bar on phones; desktop covers the button');
  // Arrange
  await page.goto('/profile');
  await page.getByTestId('account-menu').click();
  const logout = page.getByRole('dialog').getByRole('button', { name: 'Log out' });
  await expect(logout).toBeVisible();
  await holdNavigation(page, /\/sign-out$/, 1500);
  await watchBusy(logout);
  // Act (mock auth: signing out lands on the home page)
  await logout.click();
  await page.waitForURL(url => url.pathname === '/');
  // Assert
  expectAnsweredAtOnce(await busySnapshot(page));
});
