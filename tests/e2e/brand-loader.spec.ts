import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The SnatcherSeal loader (src/components/brand/brand-loader.tsx) replaces every generic spinner. Buttons have their own
 * busy state ("Shimmer", the owner's pick: the label slides to what is happening, e.g. "Signing in…", under a soft
 * passing light), and the controls that leave the page (sign-in, the landing CTA, sign-out) show it from the press until
 * the next page takes over. The owner: "the sign in button SHOULD have loaded" and "dont make the pointer spin".
 */

/** What a control looked like the moment it went busy (recorded in the page; see `watchBusy`). */
interface BusySnapshot {
  /** ms from the press to the busy state */
  after: number;
  /** the busy words are on screen, and what they say */
  wordsVisible: boolean;
  words: string;
  /** the label is out (hidden from assistive tech too) */
  idleHidden: boolean;
  /** the soft light is on */
  shineOn: boolean;
  /** spinners or loader icons inside the control; must be none */
  spinners: number;
  /** the same, read as the old page goes (pagehide): still busy, words still up */
  atLeave?: { busy: boolean; wordsVisible: boolean };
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
    const wordsUp = () => {
      const words = el.querySelector<HTMLElement>('[data-slot=button-busy]');
      return !!words && words.getBoundingClientRect().width > 0 && getComputedStyle(words).visibility === 'visible';
    };
    const record = (after: number) => {
      const shine = el.querySelector<HTMLElement>('[data-slot=button-shine]');
      const snap: Record<string, unknown> = {
        after,
        wordsVisible: wordsUp(),
        words: el.querySelector('[data-slot=button-busy]')?.textContent ?? '',
        idleHidden: el.querySelector('[data-slot=button-idle]')?.getAttribute('aria-hidden') === 'true',
        shineOn: !!shine && getComputedStyle(shine).visibility === 'visible',
        spinners: el.querySelectorAll('[data-brand-loader], .animate-spin').length,
        width: el.getBoundingClientRect().width,
        idleWidth,
        opacity: getComputedStyle(el).opacity,
        ariaDisabled: el.getAttribute('aria-disabled') === 'true' || (el as HTMLButtonElement).disabled === true,
        busyPointers: [...document.querySelectorAll('*')].filter(n =>
          /^(progress|wait)$/.test(getComputedStyle(n).cursor),
        ).length,
      };
      sessionStorage.setItem(key, JSON.stringify(snap));
      // and once more as the old page goes: the busy state must hold until the next page takes over
      addEventListener(
        'pagehide',
        () => {
          snap.atLeave = { busy: el.getAttribute('aria-busy') === 'true', wordsVisible: wordsUp() };
          sessionStorage.setItem(key, JSON.stringify(snap));
        },
        { once: true },
      );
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

/**
 * The press answered at once with `words` under the passing light (no spinner), kept its size and colour, stayed so
 * until the page left, and no pointer went busy.
 */
function expectAnsweredAtOnce(snap: BusySnapshot, words: string) {
  // the doctrine is ~100ms; the bound is looser so a busy CI runner cannot flake it
  expect(snap.after).toBeLessThan(300);
  expect(snap.ariaDisabled).toBe(true);
  expect(snap.wordsVisible).toBe(true);
  expect(snap.words).toBe(words);
  expect(snap.idleHidden).toBe(true);
  expect(snap.shineOn).toBe(true);
  expect(snap.spinners).toBe(0);
  expect(snap.atLeave, 'still busy, words up, as the page left').toEqual({ busy: true, wordsVisible: true });
  expect(Math.abs(snap.width - snap.idleWidth)).toBeLessThan(1);
  expect(snap.opacity).toBe('1');
  expect(snap.busyPointers).toBe(0);
}

test.describe('the brand loader', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ui-gallery');
    await expect(page.getByRole('heading', { name: 'UI gallery' })).toBeVisible();
  });

  test('a busy button says what it is doing under a soft light, never a spinner or loader icon', async ({ page }) => {
    // Arrange
    const save = page.getByTestId('g-load');
    // Act
    await save.click();
    // Assert
    await expect(save.locator('[data-slot=button-busy]')).toBeVisible();
    await expect(save.locator('[data-slot=button-busy]')).toHaveText('Saving…');
    await expect(save.locator('[data-slot=button-idle]')).toBeHidden();
    await expect(save.locator('[data-slot=button-shine]')).toBeVisible();
    await expect(save.locator('[data-brand-loader]')).toHaveCount(0);
    await expect(page.locator('.animate-spin')).toHaveCount(0);
  });

  test('a loading toast carries the brand loader', async ({ page }) => {
    // Act
    await page.getByTestId('g-toast-loading').click();
    // Assert
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Snatching your ticket' });
    await expect(toast).toBeVisible();
    await expect(toast.locator('[data-brand-loader]')).toBeVisible();
  });

  test('pressing Sign in shows "Signing in…" in that button at once, until the page leaves; the pointer stays', async ({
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
    expectAnsweredAtOnce(await busySnapshot(page), 'Signing in…');
    await expect(page.getByTestId('g-sign-in')).not.toHaveAttribute('aria-busy', 'true');
  });

  test('a list still loading shows the section-size loader with its words as a status', async ({ page }) => {
    const block = page.getByTestId('g-loaders').getByTestId('loader-block');
    await expect(block).toHaveAttribute('role', 'status');
    await expect(block).toContainText('Loading payments');
    await expect(block.locator('[data-brand-loader="section"]')).toBeVisible();
  });

  test('reduced motion: the loader is a still pose, and a busy button just swaps its words (nothing runs)', async ({
    page,
  }) => {
    // (the e2e config runs with prefers-reduced-motion: reduce)
    await page.getByTestId('g-load').click();
    await expect(page.getByTestId('g-load').locator('[data-slot=button-busy]')).toBeVisible();
    const running = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(a => a instanceof CSSAnimation && a.effect instanceof KeyframeEffect)
          .filter(a => (a.effect as KeyframeEffect).target?.closest('.brand-loader, [data-testid=g-load]'))
          .filter(a => a.playState === 'running' && a.effect!.getComputedTiming().iterations !== 1).length,
    );
    expect(running).toBe(0);
  });

  test.describe('with motion on', () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });

    test('a busy button: the label slides out, the words slide in, the light keeps passing; nothing rotates', async ({
      page,
    }) => {
      // Arrange: note every animation that starts in the button (the slides are over in ~0.2s)
      await page.evaluate(() => {
        const w = window as unknown as { __started: string[] };
        w.__started = [];
        document.addEventListener('animationstart', e => {
          if ((e.target as Element).closest('[data-testid=g-load]')) w.__started.push(e.animationName);
        });
      });
      // Act
      await page.getByTestId('g-load').click();
      await page.waitForTimeout(400);
      // Assert
      const started = await page.evaluate(() => (window as unknown as { __started: string[] }).__started);
      expect(started).toEqual(expect.arrayContaining(['button-words-out', 'button-words-in', 'button-shine']));
      const running = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(
            a => a instanceof CSSAnimation && (a.effect as KeyframeEffect).target?.closest('[data-testid=g-load]'),
          )
          .map(a => ({ name: (a as CSSAnimation).animationName, state: a.playState })),
      );
      expect(running).toContainEqual({ name: 'button-shine', state: 'running' });
      const frames = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(a => (a.effect as KeyframeEffect | null)?.target?.closest('.brand-loader, [data-testid=g-load]'))
          .flatMap(a => (a.effect as KeyframeEffect).getKeyframes().map(k => String(k.transform ?? ''))),
      );
      expect(frames.join(' ')).not.toMatch(/rotate/);
    });

    test('the loader: the ball bobs and the sea rolls; nothing rotates', async ({ page }) => {
      // Assert (the gallery's loader sizes are always on)
      const names = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(a => (a.effect as KeyframeEffect | null)?.target?.closest('[data-testid=g-loader-sizes]'))
          .map(a => (a as CSSAnimation).animationName),
      );
      expect(names).toEqual(expect.arrayContaining(['loader-bob', 'loader-roll']));
      const frames = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(a => (a.effect as KeyframeEffect | null)?.target?.closest('.brand-loader'))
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

  test('header: pressing Sign in shows "Signing in…" in it at once, until the page leaves; a double press hops once', async ({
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
    expectAnsweredAtOnce(await busySnapshot(page), 'Signing in…');
    expect(hops).toHaveLength(1);
  });

  // a 390px phone and a 320px one (under 360px the header tightens its gaps and wordmark)
  for (const locale of ['en', 'ms', 'zh'] as const)
    for (const width of [390, 320])
      test(`header (${locale}, ${width}px): Sign in, whose width fits its busy words, still fits the phone header`, async ({
        page,
        baseURL,
      }) => {
        // Arrange
        await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/terms');
        const signIn = page.getByTestId('header-sign-in');
        await expect(signIn).toBeVisible();
        // Assert: no sideways scroll, and the whole button is on screen
        const fit = await signIn.evaluate(el => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, vw: innerWidth, scroll: document.documentElement.scrollWidth };
        });
        expect(fit.scroll).toBeLessThanOrEqual(fit.vw);
        expect(fit.left).toBeGreaterThanOrEqual(0);
        expect(fit.right).toBeLessThanOrEqual(fit.vw);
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
    const loader = signIn.locator('[data-slot=button-busy]');
    // Act: press; the hop is stopped and the page stays
    await signIn.click({ noWaitAfter: true });
    // Assert: busy, and repeat presses are ignored for now
    await expect(signIn).toHaveAttribute('aria-busy', 'true');
    await expect(signIn).toHaveAttribute('aria-disabled', 'true');
    await expect(loader).toBeVisible();
    await expect(loader).toHaveText('Signing in…');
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

  test('landing: pressing the final CTA goes through sign-in with "Signing in…" in it', async ({ page }) => {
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
    expectAnsweredAtOnce(await busySnapshot(page), 'Signing in…');
  });
});

test('sign-out: pressing Log out shows "Logging out…" in it until the page leaves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the same sheet opens from the tab bar on phones; desktop covers the button');
  // Arrange
  await page.goto('/profile');
  await page.getByTestId('account-menu').click();
  const logout = page.getByRole('dialog').getByRole('button', { name: /^Log(ging)? out/ });
  await expect(logout).toBeVisible();
  await holdNavigation(page, /\/sign-out$/, 1500);
  await watchBusy(logout);
  // Act (mock auth: signing out lands on the home page)
  await logout.click();
  await page.waitForURL(url => url.pathname === '/');
  // Assert
  expectAnsweredAtOnce(await busySnapshot(page), 'Logging out…');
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
    const button = page.getByRole('dialog').getByRole('button', { name: /^Log(ging)? out/ });
    await expect(button).toBeVisible();
    return button;
  };
  /** Still inside the repeat-press guard (LEAVING_GUARD_MS = 3s, with margin), so "disabled" must still hold. */
  let pressed = 0;
  const inGuard = () => Date.now() - pressed < 2500;
  const expectBusyAndGuarded = async (button: typeof logout) => {
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button.locator('[data-slot=button-busy]')).toHaveText('Logging out…');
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
  logout = page.getByRole('dialog').getByRole('button', { name: /^Log(ging)? out/ });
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

test.describe('busy button timing (on the press; once shown at least ~400ms, so it never blinks)', () => {
  /** Press `testId` and sample every frame for 2.5s: is it busy, and are its busy words on screen? */
  async function pressAndSample(page: Page, testId: string) {
    return page.evaluate(async id => {
      const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
      const layer = el.querySelector('[data-slot=button-busy]')!;
      const out: { t: number; busy: boolean; disabled: boolean; shown: boolean }[] = [];
      const t0 = performance.now();
      el.click();
      await new Promise<void>(done => {
        const tick = () => {
          const t = performance.now() - t0;
          out.push({
            t,
            busy: el.getAttribute('aria-busy') === 'true',
            disabled: (el as HTMLButtonElement).disabled,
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
  /** busy (aria-busy, not pressable) in exactly the frames its words are up: never "Saving…" on a pressable button */
  const expectBusyWhileShown = (f: { t: number; busy: boolean; disabled: boolean; shown: boolean }[]) => {
    // not pressable in exactly those frames (the real disabled, not only aria-busy): a second press cannot slip in
    expect(
      f.filter(x => x.shown !== x.disabled).map(x => Math.round(x.t)),
      'disabled must match the busy words',
    ).toEqual([]);
    expect(
      f.filter(x => x.shown && !x.busy).map(x => Math.round(x.t)),
      'words up on a button that is no longer busy',
    ).toEqual([]);
    expect(
      f.filter(x => !x.shown && x.busy).map(x => Math.round(x.t)),
      'busy with no words up',
    ).toEqual([]);
  };
  /** when the busy words were on screen: one unbroken stretch (a flicker or a gap fails), or null if never */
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

  test('a quick save (0.15s) shows its words on the press and keeps them ~400ms: a calm beat, never a blink', async ({
    page,
  }) => {
    const f = await pressAndSample(page, 'g-debounce-quick');
    expect(f[0]!.busy, 'busy from the first frame').toBe(true);
    expect(f[0]!.shown, 'words from the first frame').toBe(true);
    const span = shownSpan(f)!;
    expect(span.last).toBeGreaterThanOrEqual(360);
    expect(span.last).toBeLessThan(800); // and then it goes: not stuck
    expectBusyWhileShown(f);
  });

  test('a save of 0.38s shows its words on the press and keeps them at least ~400ms', async ({ page }) => {
    const f = await pressAndSample(page, 'g-debounce-edge');
    expect(f[0]!.shown, 'words from the first frame').toBe(true);
    const span = shownSpan(f)!;
    expect(span.last).toBeGreaterThanOrEqual(370);
    expect(span.last).toBeLessThan(900); // and then it goes: not stuck
    expectBusyWhileShown(f);
  });

  test('a slow save (1.5s) shows its words from the press until it is done', async ({ page }) => {
    const f = await pressAndSample(page, 'g-debounce-slow');
    expect(f[0]!.shown, 'words from the first frame').toBe(true);
    const span = shownSpan(f)!;
    expect(span.last).toBeGreaterThanOrEqual(1450);
    expect(span.last).toBeLessThan(1800); // gone once done: not stuck
    expectBusyWhileShown(f);
  });
});

test.describe('page placeholder minimum (in place, never a blink)', () => {
  type Frame = {
    t: number;
    on: boolean;
    held: boolean;
    content: boolean;
    bar: boolean;
    partial: boolean;
    focusInMain: boolean;
    active: string;
    clicks: number;
  };
  /** Press `id` and sample every frame for `ms`: what is actually painted (not just in the DOM). */
  function pressAndWatch(page: Page, id: string, ms = 1600) {
    return page.evaluate(
      async ({ id, ms }) => {
        // painted = no ancestor at opacity 0, hidden or display none (the hold hides the arrived page by opacity)
        const painted = (el: Element | null) => {
          if (!el) return false;
          for (let n: Element | null = el; n; n = n.parentElement) {
            const cs = getComputedStyle(n);
            if (Number(cs.opacity) < 0.05 || cs.visibility === 'hidden' || cs.display === 'none') return false;
          }
          return true;
        };
        const q = (x: string) => document.querySelector(`[data-testid="${id}-${x}"]`);
        const out: Frame[] = [];
        const t0 = performance.now();
        const btn = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
        btn.focus();
        btn.click();
        await new Promise<void>(done => {
          const tick = () => {
            const t = performance.now() - t0;
            const a = document.activeElement;
            out.push({
              t,
              on: [...document.querySelectorAll('[data-testid="loading-seal-ticket"]')].some(painted),
              held: !!document.querySelector('[data-route-hold-layer][data-holding]'),
              content: painted(q('content')),
              bar: painted(q('bar')),
              partial: painted(q('partial')),
              focusInMain: !!a && a !== document.body && !!document.getElementById('main')?.contains(a),
              active: a?.getAttribute('data-testid') ?? a?.tagName ?? '',
              clicks: (window as unknown as { __demoClicks?: number }).__demoClicks ?? 0,
            });
            if (t < ms) requestAnimationFrame(tick);
            else done();
          };
          requestAnimationFrame(tick);
        });
        return out;
      },
      { id, ms },
    );
  }
  const whenHeld = (page: Page) =>
    page.waitForFunction(() => !!document.querySelector('[data-route-hold-layer][data-holding]'), null, {
      polling: 'raf',
    });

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
    const f = await pressAndWatch(page, 'g-placeholder');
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
    await expect(page.locator('[data-route-hold-layer][data-holding]')).toHaveCount(0);
    await expect(page.locator('#route-hold-style')).toHaveText('');
    await expect(page.getByTestId('g-placeholder')).toBeFocused();
    await expect(page.locator('[data-route-hold-layer] *')).toHaveCount(0);
  });

  /**
   * Run `act` while the hold is on, and record (at the document, in the capture phase, so before the hold's own
   * listener on <main> ends it) whether the hold was really on when the trusted `type` event arrived. A slow runner
   * can miss the ~250ms window; then the demo resets and it tries again, so the test never quietly becomes an
   * after-the-hold test.
   */
  async function duringHold(
    page: Page,
    type: 'pointerdown' | 'focusin',
    act: () => Promise<void>,
  ): Promise<{ heldAfterEvent: boolean }> {
    type W = { __hold?: { before: boolean | null; after: boolean | null } };
    for (let attempt = 0; attempt < 4; attempt++) {
      const watching = pressAndWatch(page, 'g-placeholder');
      await whenHeld(page);
      // listen only now: the demo itself moves focus when it starts. Both reads happen inside the one event dispatch
      // (no timer can run in between): first at window capture, before the hold's own capture listener on <main>;
      // then at document bubble, after it and after the target.
      await page.evaluate(t => {
        const w = window as unknown as W;
        const held = () => !!document.querySelector('[data-route-hold-layer][data-holding]');
        w.__hold = { before: null, after: null };
        addEventListener(t, () => w.__hold!.before === null && (w.__hold!.before = held()), {
          capture: true,
          once: true,
        });
        document.addEventListener(t, () => w.__hold!.after === null && (w.__hold!.after = held()), { once: true });
      }, type);
      await act();
      const hold = await page.evaluate(() => (window as unknown as W).__hold!);
      await watching;
      if (hold.before === true) return { heldAfterEvent: hold.after !== false };
      await page.waitForTimeout(2700); // the demo tidies up before the next try
    }
    throw new Error(`no ${type} landed while the hold was on in 4 tries`);
  }
  const demoClicks = (page: Page) =>
    page.evaluate(() => (window as unknown as { __demoClicks?: number }).__demoClicks ?? 0);

  test('a real tap during the hold is never lost: it ends the hold and presses what is under it', async ({ page }) => {
    test.setTimeout(60_000); // room for a retry when a slow runner misses the hold window
    let before = 0;
    let after = 0;
    // Act: a real tap where the loaded action sits, landing while it is still held (checked at the event itself)
    const { heldAfterEvent } = await duringHold(page, 'pointerdown', async () => {
      before = await demoClicks(page);
      const action = (await page.getByTestId('g-placeholder-action').boundingBox())!;
      await page.mouse.click(action.x + action.width / 2, action.y + action.height / 2);
      after = await demoClicks(page);
    });
    // Assert: that tap itself ended the hold (in the same event), and went through (one press)
    expect(heldAfterEvent).toBe(false);
    expect(after - before).toBe(1);
  });

  test('the page focusing a field during the hold ends it, and the focus stays', async ({ page }) => {
    test.setTimeout(60_000); // room for a retry when a slow runner misses the hold window
    // Act: the page's own focus call (as a page that focuses a field on arrival does), while held
    const { heldAfterEvent } = await duringHold(page, 'focusin', async () => {
      await page.getByTestId('g-placeholder-action').focus();
    });
    // Assert: the focus itself ended the hold (in the same event), and the focus stays
    expect(heldAfterEvent).toBe(false);
    await expect(page.getByTestId('g-placeholder-action')).toBeFocused();
  });

  test('a nested placeholder of the same load takes over at once: one wait, no gap, no second delay', async ({
    page,
  }) => {
    // Act: the section arrives at 0.45s with a nested placeholder of its own, and is complete at 1.45s
    const f = await pressAndWatch(page, 'g-placeholder-nested', 1900);
    // Assert: from the first paint of a loader until the content, a loader (or the partial page with its nested
    // loader) is always painted: the nested one does not start invisible for another ~300ms
    const first = f.find(x => x.on)!;
    const done = f.find(x => x.content)!;
    expect(first, 'a loader painted').toBeDefined();
    expect(done, 'content painted').toBeDefined();
    expect(f.filter(x => x.t >= first.t && x.t < done.t && !x.on).map(x => Math.round(x.t))).toEqual([]);
    expect(f.some(x => x.partial && x.on)).toBe(true);
    // and the hand-off ended the hold: the partial page was not kept hidden for the old minimum
    const partialAt = f.find(x => x.partial)!.t;
    expect(partialAt).toBeLessThan(560);
  });

  test('a new navigation ends a hold at once', async ({ page }) => {
    // Arrange
    const watching = pressAndWatch(page, 'g-placeholder');
    await whenHeld(page);
    // Act: a real press on a nav link (outside <main>: the header on desktop, the tab bar on a phone)
    const link = page.locator('header a[href^="/bookings"]:visible, nav a[href^="/bookings"]:visible').first();
    await link.click({ noWaitAfter: true });
    const heldAfter = await page.evaluate(() => !!document.querySelector('[data-route-hold-layer][data-holding]'));
    await watching.catch(() => undefined); // the page may navigate away under the sampler
    // Assert
    expect(heldAfter).toBe(false);
  });

  test('a #hash link is not a navigation: the hold stays', async ({ page }) => {
    // Arrange: an in-page #hash link outside <main> (Skip to content itself moves focus into <main>, which counts as
    // using the page and rightly ends the hold, so it cannot show the navigation rule on its own)
    await page.evaluate(() => {
      const a = document.createElement('a');
      a.href = '#nowhere';
      a.textContent = 'jump';
      a.dataset.testid = 'hash-link';
      a.style.cssText = 'position:fixed;top:0;left:0;z-index:99;padding:8px;background:#fff';
      document.body.prepend(a);
    });
    type W = { __hash?: { before: boolean | null; after: boolean | null } };
    let result: { before: boolean | null; after: boolean | null } = { before: null, after: null };
    let f: Awaited<ReturnType<typeof pressAndWatch>> = [];
    for (let attempt = 0; attempt < 4 && result.before !== true; attempt++) {
      if (attempt) await page.waitForTimeout(2700); // a slow runner missed the hold: let the demo tidy up, try again
      const watching = pressAndWatch(page, 'g-placeholder');
      await whenHeld(page);
      // read the hold inside the events themselves (a slow round trip could otherwise outlast the hold): at the press,
      // and when the #hash has changed
      await page.evaluate(() => {
        const w = window as unknown as W;
        const held = () => !!document.querySelector('[data-route-hold-layer][data-holding]');
        w.__hash = { before: null, after: null };
        addEventListener('click', () => (w.__hash!.before = held()), { capture: true, once: true });
        addEventListener('hashchange', () => (w.__hash!.after = held()), { once: true });
      });
      // Act: a real press on it
      await page.getByTestId('hash-link').click();
      await page.waitForFunction(() => (window as unknown as W).__hash!.after !== null);
      result = await page.evaluate(() => (window as unknown as W).__hash!);
      f = await watching;
      await page.evaluate(() => history.replaceState(history.state, '', location.pathname + location.search));
    }
    // Assert: held at the press and still held once the #hash moved; the placeholder still had its full minimum
    expect(result).toEqual({ before: true, after: true });
    const on = f.filter(x => x.on);
    expect(on[on.length - 1]!.t - on[0]!.t).toBeGreaterThanOrEqual(360);
  });

  test('the arrived page opening a full-screen layer ends the hold: the old skeleton never comes back', async ({
    page,
  }) => {
    // Act: the section arrives at 0.45s and opens a full-screen "saving" layer for 0.15s (inside the old minimum)
    const f = await page.evaluate(async () => {
      const out: { t: number; overlay: boolean; held: boolean; on: boolean }[] = [];
      const t0 = performance.now();
      document.querySelector<HTMLElement>('[data-testid="g-placeholder-overlay"]')!.click();
      await new Promise<void>(done => {
        const tick = () => {
          const t = performance.now() - t0;
          const ticket = document.querySelector('[data-testid="loading-seal-ticket"]');
          out.push({
            t,
            overlay: !!document.querySelector('[data-testid="g-placeholder-overlay-overlay"]'),
            held: !!document.querySelector('[data-route-hold-layer][data-holding]'),
            on: !!ticket && Number(getComputedStyle(ticket.parentElement!.parentElement!).opacity) > 0.05,
          });
          if (t < 1200) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      return out;
    });
    // Assert: the layer showed; from then on no hold and no old placeholder
    const shown = f.find(x => x.overlay);
    expect(shown, 'the layer showed').toBeDefined();
    expect(f.filter(x => x.t >= shown!.t && (x.held || x.on)).map(x => Math.round(x.t))).toEqual([]);
  });

  test('the hold is installed before hydration (a hard load with no JS still gets it)', async ({ browser }, info) => {
    // Arrange: no app JS at all
    const context = await browser.newContext({ ...info.project.use, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    await page.route(/\/_next\/static\/.*\.js/, r => r.abort());
    // Act
    await page.goto('/ui-gallery');
    // Assert
    expect(await page.evaluate(() => (window as unknown as { __routeHold?: number }).__routeHold)).toBe(1);
    await expect(page.locator('[data-route-hold-layer]')).toHaveCount(1);
    await context.close();
  });

  test('the inline hold script causes no hydration warning', async ({ page }) => {
    // Arrange
    const problems: string[] = [];
    page.on('console', m => {
      if ((m.type() === 'error' || m.type() === 'warning') && /hydrat|did not match/i.test(m.text()))
        problems.push(m.text());
    });
    page.on('pageerror', e => problems.push(e.message));
    // Act
    for (const p of ['/ui-gallery', '/bookings', '/']) {
      await page.goto(p);
      // settled: a page may still rewrite its own URL (/bookings adds ?userId=), which would cut the next goto short
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(800);
    }
    // Assert
    expect(problems).toEqual([]);
  });
});

test('signed in: the landing hero CTA shows its loader on the press', async ({ page }) => {
  // Arrange: signed in (the default mock viewer); the next page takes a while
  await page.goto('/');
  const cta = page.locator('[data-testid="hero-search"] button[type="submit"]');
  await expect(cta).toBeVisible();
  await page.waitForTimeout(500); // hydrated
  await page.route(/\/schedules.*_rsc=/, async route => {
    await new Promise(r => setTimeout(r, 1500));
    await route.continue();
  });
  // Act: press, and read it in the very next frame
  const snap = await cta.evaluate(async el => {
    const t0 = performance.now();
    (el as HTMLElement).click();
    await new Promise(r => requestAnimationFrame(() => r(null)));
    const layer = el.querySelector('[data-slot=button-busy]')!;
    return {
      after: performance.now() - t0,
      busy: el.getAttribute('aria-busy') === 'true',
      shown: getComputedStyle(layer).visibility === 'visible',
    };
  });
  // Assert
  expect(snap.busy).toBe(true);
  expect(snap.shown).toBe(true);
  expect(snap.after).toBeLessThan(300);
});

test.describe('page placeholder minimum without the Navigation API (Back/Forward via popstate)', () => {
  test.beforeEach(async ({ page }) => {
    // the fallback path: a browser with no window.navigation
    await page.addInitScript(() => {
      Object.defineProperty(window, 'navigation', { value: undefined, configurable: true });
    });
    await page.goto('/ui-gallery');
    await page.getByTestId('g-placeholder').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500); // hydrated
    // an in-app navigation happened before (the URL moved on without a popstate)
    await page.evaluate(() => history.pushState(history.state, '', '/ui-gallery?from=spa'));
  });
  const held = (page: Page) => page.evaluate(() => !!document.querySelector('[data-route-hold-layer][data-holding]'));
  const startHold = async (page: Page) => {
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-testid="g-placeholder"]')!.click());
    await page.waitForFunction(() => !!document.querySelector('[data-route-hold-layer][data-holding]'), null, {
      polling: 'raf',
    });
  };

  test('a #hash-only Back/Forward keeps the hold', async ({ page }) => {
    // Arrange
    await startHold(page);
    // Act: a #hash jump, then Back to the same page without it (hash-only popstate), all in one go, reading the hold
    // inside every popstate (after the hold's own listener), so a slow round trip cannot outlast the hold
    const seen = await page.evaluate(async () => {
      const held = () => !!document.querySelector('[data-route-hold-layer][data-holding]');
      const before = held();
      const inPopstate: { hash: string; held: boolean }[] = [];
      const listen = () => inPopstate.push({ hash: location.hash, held: held() });
      addEventListener('popstate', listen);
      // the jump to #nowhere first (its hashchange is a later task), then Back, done once the #hash is gone again
      await new Promise<void>(done => {
        const onHash = () => {
          if (location.hash === '#nowhere') history.back();
          else if (location.hash === '') {
            removeEventListener('hashchange', onHash);
            done();
          }
        };
        addEventListener('hashchange', onHash);
        location.hash = 'nowhere';
      });
      removeEventListener('popstate', listen);
      return { before, inPopstate };
    });
    // Assert: held before, and still held at the Back popstate (the one back to no #hash) and every other one
    expect(seen.before).toBe(true);
    expect(seen.inPopstate).toContainEqual({ hash: '', held: true });
    expect(seen.inPopstate.every(p => p.held)).toBe(true);
  });

  test('Back to another page ends the hold', async ({ page }) => {
    // Arrange
    await startHold(page);
    // Act: Back, to /ui-gallery without the query
    await page.evaluate(() => history.back());
    await page.waitForFunction(() => location.search === '');
    // Assert
    expect(await held(page)).toBe(false);
  });
});
