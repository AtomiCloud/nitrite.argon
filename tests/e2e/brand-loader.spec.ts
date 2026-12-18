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

/**
 * The hop to `pattern` takes `ms`, then lands on a still stand-in for Logto's hosted page (mock auth would bounce a
 * signed-out viewer on through more redirects, so the page would still be moving when the test reads its snapshot).
 */
async function standInForLogto(page: Page, pattern: RegExp, ms: number) {
  await page.route(pattern, async route => {
    await new Promise(r => setTimeout(r, ms));
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><title>Sign in</title><p>Logto</p>',
    });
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
    await standInForLogto(page, /\/sign-in$/, 1500);
    const hops: string[] = [];
    page.on('request', r => {
      if (r.isNavigationRequest() && new URL(r.url()).pathname === '/sign-in') hops.push(r.url());
    });
    await watchBusy(signIn);
    // Act: a nervous double press
    await signIn.dblclick();
    await page.waitForURL(/\/sign-in$/);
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

  test('header: a stopped hop stays busy; a new-tab click still works; after the guard a press retries', async ({
    page,
    isMobile,
  }) => {
    // Arrange: the first hop is stopped (as Esc or a dropped connection would), the retry goes through
    await page.goto('/terms');
    const signIn = page.getByTestId('header-sign-in');
    await expect(signIn).toBeVisible();
    let stop = true;
    const hops: string[] = [];
    await page.route(/\/sign-in$/, route => {
      hops.push(route.request().url());
      return stop ? route.abort('aborted') : route.continue();
    });
    const loader = signIn.locator('[data-slot=button-busy] [data-brand-loader]');
    // Act: press; the hop is stopped and the page stays
    await signIn.click({ noWaitAfter: true });
    // Assert: busy, and repeat presses are ignored for now
    await expect(signIn).toHaveAttribute('aria-busy', 'true');
    await expect(signIn).toHaveAttribute('aria-disabled', 'true');
    await expect(loader).toBeVisible();
    if (!isMobile) {
      // a new-tab click is never blocked, even during the guard (force: Playwright would otherwise wait for
      // aria-disabled to clear before clicking)
      await expect(signIn).toHaveAttribute('aria-disabled', 'true');
      const opened = page.context().waitForEvent('page');
      await signIn.click({ modifiers: ['ControlOrMeta'], force: true });
      await (await opened).close();
      await expect(signIn).toHaveAttribute('aria-busy', 'true'); // and this tab is untouched
    }
    // after the guard it is still busy (nothing clears it on a timer) but a press can retry
    await expect(signIn).not.toHaveAttribute('aria-disabled', 'true', { timeout: 5000 });
    await expect(signIn).toHaveAttribute('aria-busy', 'true');
    await expect(loader).toBeVisible();
    stop = false;
    const left = page.waitForEvent('framenavigated', f => f === page.mainFrame());
    await signIn.click({ noWaitAfter: true });
    await left;
    expect(hops).toHaveLength(2);
  });

  test('landing: pressing the final CTA goes through sign-in with the loader in it', async ({ page }) => {
    // Arrange
    await page.goto('/');
    const cta = page.locator('section[aria-labelledby=cta-title] a');
    await expect(cta).toHaveAttribute('href', /^\/sign-in\?/);
    // the hop takes a while, then lands on a stand-in for Logto's page (mock auth would bounce a signed-out viewer from
    // /sign-in to /schedules and back to /sign-in)
    await page.route(/\/sign-in\?/, async route => {
      await new Promise(r => setTimeout(r, 1500));
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><title>Sign in</title><p>Logto</p>',
      });
    });
    await cta.scrollIntoViewIfNeeded();
    await watchBusy(cta);
    // Act
    await cta.click();
    await page.waitForURL(/\/sign-in\?/);
    await page.waitForLoadState('load');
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

test('sign-out: a stopped log out stays busy and guarded across closing the sheet and the other account entry, then retries', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'the same sheet opens from the tab bar on phones; desktop covers the button');
  // Arrange
  await page.goto('/profile');
  let stop = true;
  let posts = 0;
  await page.route(/\/sign-out$/, route => {
    posts += 1;
    return stop ? route.abort('aborted') : route.continue();
  });
  const open = async () => {
    await page.getByTestId('account-menu').click();
    const button = page.getByRole('dialog').getByRole('button', { name: 'Log out' });
    await expect(button).toBeVisible();
    return button;
  };
  /** Still inside the repeat-press guard (LEAVING_GUARD_MS = 3s, with margin), so "disabled" must still hold. */
  let pressed = 0;
  const inGuard = () => Date.now() - pressed < 2500;
  const expectBusyAndGuarded = async (button: typeof logout) => {
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button.locator('[data-slot=button-busy] [data-brand-loader]')).toBeVisible();
    if (inGuard()) expect(await button.isDisabled()).toBe(true);
    else
      test.info().annotations.push({ type: 'slow', description: 'guard over before the check; disabled not asserted' });
  };
  // Act: press; the hop is stopped
  let logout = await open();
  pressed = Date.now();
  await logout.click({ noWaitAfter: true });
  await expect(logout).toBeDisabled();
  // close and reopen the sheet: still busy, still guarded
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  logout = await open();
  await expectBusyAndGuarded(logout);
  // the other account entry (a resize to a phone: the tab bar's Account opens its own sheet): the same log out state
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Account' }).click();
  logout = page.getByRole('dialog').getByRole('button', { name: 'Log out' });
  await expect(logout).toBeVisible();
  await expectBusyAndGuarded(logout);
  // after the guard: still busy, pressable again, and the retry logs out
  await expect(logout).toBeEnabled({ timeout: 5000 });
  await expect(logout).toHaveAttribute('aria-busy', 'true');
  stop = false;
  await logout.click({ noWaitAfter: true });
  await page.waitForURL(url => url.pathname === '/');
  expect(posts).toBe(2);
});

test.describe('debounced button loader (a fast connection feels snappy: no flicker)', () => {
  /** Press `testId` and sample every frame for 2.5s: is it busy, and is its loader layer on screen? */
  async function pressAndSample(page: Page, testId: string) {
    return page.evaluate(async id => {
      const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
      const layer = el.querySelector('[data-slot=button-busy]')!;
      const out: { t: number; busy: boolean; shown: boolean }[] = [];
      const t0 = performance.now();
      el.click();
      await new Promise<void>(done => {
        const tick = () => {
          const t = performance.now() - t0;
          out.push({
            t,
            busy: el.getAttribute('aria-busy') === 'true',
            shown: getComputedStyle(layer).visibility === 'visible',
          });
          if (t < 2500) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      return out;
    }, testId);
  }
  /** when the loader was on screen: one unbroken stretch (a flicker or a gap fails), or null if never */
  const shownSpan = (f: { t: number; shown: boolean }[]) => {
    const on = f.filter(x => x.shown);
    if (!on.length) return null;
    const first = on[0]!.t;
    const last = on[on.length - 1]!.t;
    expect(
      f.filter(x => x.t > first && x.t < last && !x.shown).map(x => Math.round(x.t)),
      'no gap',
    ).toEqual([]);
    return { first, last };
  };

  test.beforeEach(async ({ page }) => {
    await page.goto('/ui-gallery');
    await expect(page.getByTestId('g-debounce')).toBeVisible();
    await page.waitForTimeout(500); // hydrated
  });

  test('a quick save (0.15s) goes busy at once but never shows the loader', async ({ page }) => {
    const f = await pressAndSample(page, 'g-debounce-quick');
    expect(f[0]!.busy, 'busy from the first frame').toBe(true);
    expect(shownSpan(f)).toBeNull();
  });

  test('a save just over the delay (0.38s) shows the loader after ~300ms and keeps it at least ~400ms', async ({
    page,
  }) => {
    const f = await pressAndSample(page, 'g-debounce-edge');
    expect(f[0]!.busy, 'busy from the first frame').toBe(true);
    const span = shownSpan(f);
    expect(span).not.toBeNull();
    expect(span!.first).toBeGreaterThanOrEqual(280);
    expect(span!.last - span!.first).toBeGreaterThanOrEqual(360);
    expect(span!.last).toBeLessThan(900); // and then it goes: not stuck
  });

  test('a slow save (1.5s) shows the loader after ~300ms until it is done', async ({ page }) => {
    const span = shownSpan(await pressAndSample(page, 'g-debounce-slow'));
    expect(span).not.toBeNull();
    expect(span!.first).toBeGreaterThanOrEqual(280);
    expect(span!.last).toBeGreaterThanOrEqual(1450);
    expect(span!.last).toBeLessThan(1800); // gone once done: not stuck
  });
});

test.describe('page placeholder minimum (in place, never a blink)', () => {
  type Frame = { t: number; on: boolean; held: boolean; content: boolean; bar: boolean; slow: boolean };
  /** Press `ids` in turn (each after `gaps[i]` ms) and sample every frame for `ms`: what is actually painted. */
  async function pressAndWatch(page: Page, ids: string[], gaps: number[], ms = 1600) {
    return page.evaluate(
      async ({ ids, gaps, ms }) => {
        // painted = no ancestor at opacity 0 or visibility hidden (opacity is what the hold uses on the arrived page)
        const painted = (el: Element | null) => {
          if (!el) return false;
          for (let n: Element | null = el; n; n = n.parentElement) {
            const cs = getComputedStyle(n);
            if (Number(cs.opacity) < 0.05 || cs.visibility === 'hidden' || cs.display === 'none') return false;
          }
          return true;
        };
        const out: Frame[] = [];
        const t0 = performance.now();
        const btn = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
        btn(ids[0]!).focus();
        btn(ids[0]!).click();
        let at = 0;
        ids.slice(1).forEach((id, i) => {
          at += gaps[i]!;
          setTimeout(() => btn(id).click(), at);
        });
        await new Promise<void>(done => {
          const tick = () => {
            const t = performance.now() - t0;
            const tickets = [...document.querySelectorAll('[data-testid="loading-seal-ticket"]')];
            out.push({
              t,
              on: tickets.some(x => painted(x) && !x.closest('[data-testid="g-placeholder-slow-placeholder"]')),
              held: document.documentElement.hasAttribute('data-route-hold'),
              content: painted(document.querySelector(`[data-testid="${ids[0]}-content"]`)),
              bar: painted(document.querySelector(`[data-testid="${ids[0]}-bar"]`)),
              slow: tickets.some(x => painted(x) && !!x.closest('[data-testid="g-placeholder-slow-placeholder"]')),
            });
            if (t < ms) requestAnimationFrame(tick);
            else done();
          };
          requestAnimationFrame(tick);
        });
        return out;
      },
      { ids, gaps, ms },
    );
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/ui-gallery');
    await page.getByTestId('g-placeholder').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500); // hydrated
  });

  test('once shown it stays at least ~400ms even when the content arrives right after; the content (and its fixed bar) waits unseen', async ({
    page,
  }) => {
    // Arrange: the section loads for 0.45s behind a page placeholder, then React swaps it for the content (as it does
    // a route's fallback): shown at ~0.3s, it would be on screen ~0.15s without the minimum
    // Act
    const f = await pressAndWatch(page, ['g-placeholder'], []);
    // Assert: invisible for the first ~300ms, then one unbroken stretch of at least ~400ms
    const on = f.filter(x => x.on);
    expect(on.length, 'placeholder painted').toBeGreaterThan(0);
    const first = on[0]!.t;
    const last = on[on.length - 1]!.t;
    expect(first).toBeGreaterThanOrEqual(280);
    expect(last - first).toBeGreaterThanOrEqual(360);
    expect(f.filter(x => x.t > first && x.t < last && !x.on).map(x => Math.round(x.t))).toEqual([]);
    // the content arrived during the minimum and waited unpainted, fixed bar included; then it showed
    expect(f.some(x => x.held)).toBe(true);
    expect(f.filter(x => x.on && (x.content || x.bar)).map(x => Math.round(x.t))).toEqual([]);
    expect(f[f.length - 1]!.content).toBe(true);
    expect(f[f.length - 1]!.bar).toBe(true);
    // nothing left behind: no hold, focus where the user left it
    await expect(page.locator('html')).not.toHaveAttribute('data-route-hold');
    await expect(page.getByTestId('g-placeholder')).toBeFocused();
    await expect(page.locator('[data-route-hold-layer] *')).toHaveCount(0);
  });

  test('a new loader (the user moved on) ends a hold at once', async ({ page }) => {
    // Act: load the quick section, and ~0.5s in (while it is held) start the slow one
    const f = await pressAndWatch(page, ['g-placeholder', 'g-placeholder-slow'], [500]);
    // Assert: the hold ended when the new placeholder came in, well before its 400ms; the new one shows after its delay
    const heldAt = f.filter(x => x.held).map(x => x.t);
    expect(heldAt.length, 'was held').toBeGreaterThan(0);
    expect(heldAt[heldAt.length - 1]!).toBeLessThan(560);
    const slow = f.find(x => x.slow);
    expect(slow, 'the new placeholder shows').toBeDefined();
    expect(slow!.t).toBeGreaterThanOrEqual(780);
    expect(f.filter(x => x.on && x.slow)).toEqual([]); // never two placeholders at once
  });
});
