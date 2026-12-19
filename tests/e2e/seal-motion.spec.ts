import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The seal's motion system (src/components/brand/seal.tsx, src/app/motion.css):
 * reduced motion = still, off screen / hidden tab = paused, never shifts layout,
 * blinks on its own, reacts to the cursor and to a tap.
 */
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** running (not paused/finished) animations inside the element */
const running = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate(el => el.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length);

/** every seal on the page: its computed position, whether it shows, and its box (page coordinates) */
const sealLayout = (page: Page) =>
  page.locator('.seal').evaluateAll(els =>
    els.map(el => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        classes: el.className,
        position: cs.position,
        shown: cs.display !== 'none' && r.width > 0,
        left: r.left,
        right: r.right,
        top: r.top + window.scrollY,
        viewport: window.innerWidth,
      };
    }),
  );

test.describe('layout: the seal sits where each page puts it', () => {
  // the caller's position classes must win (an unlayered .seal rule once beat Tailwind's `absolute`)
  for (const [name, path] of [
    ['landing', '/'],
    ['profile', '/profile'],
    ['trips (footer seal)', '/bookings'],
    ['404', '/this-page-does-not-exist'],
    ['register', '/register'],
  ] as const) {
    test(`${name}: computed position follows the classes, and every shown seal is inside the viewport`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      if (path === '/register')
        await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-new-user', url: baseURL! }]);
      await page.goto(path);
      await expect(page.locator('.seal').first()).toBeAttached(); // some pages show their seal on desktop only
      await page.waitForLoadState('networkidle').catch(() => undefined);

      // act
      const seals = await sealLayout(page);

      // assert
      expect(seals.length).toBeGreaterThan(0);
      for (const s of seals) {
        const wanted = /(^|\s)absolute(\s|$)/.test(s.classes) ? 'absolute' : 'relative'; // no responsive position classes are used on seals
        expect(s.position, s.classes).toBe(wanted);
        if (!s.shown) continue;
        expect(s.left, s.classes).toBeGreaterThanOrEqual(-1);
        expect(s.right, s.classes).toBeLessThanOrEqual(s.viewport + 1);
      }
    });
  }

  test('desktop: the footer seal perches on the wave, above the footer', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the footer seal is desktop-only');
    // arrange
    await page.goto('/bookings');
    await page.waitForLoadState('networkidle').catch(() => undefined); // the list may settle its URL first
    const seal = page.locator('footer .seal');
    await expect(seal).toBeVisible();

    // act: read both boxes in one go, retried if a late navigation swaps the page out
    const read = () =>
      page.evaluate(() => {
        const el = document.querySelector('footer .seal')!;
        const footer = document.querySelector('footer')!;
        return {
          position: getComputedStyle(el).position,
          above: el.getBoundingClientRect().top < footer.getBoundingClientRect().top,
        };
      });

    // assert
    await expect.poll(read).toEqual({ position: 'absolute', above: true });
  });

  test('register: the seal peeks out above the card, behind it', async ({ page, baseURL }) => {
    // arrange
    await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-new-user', url: baseURL! }]);
    await page.goto('/register');
    const seal = page.locator('.seal').first();
    const card = page.locator('h1').locator('xpath=ancestor::div[contains(@class,"rounded-[1.75rem]")][1]');

    // act
    const sealBox = (await seal.boundingBox())!;
    const cardBox = (await card.boundingBox())!;

    // assert: absolute, above the card's top edge, at its right side, and it does not push the card's content down
    expect(await seal.evaluate(el => getComputedStyle(el).position)).toBe('absolute');
    expect(sealBox.y).toBeLessThan(cardBox.y);
    expect(sealBox.x + sealBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
    const headingGap = (await page.locator('h1').boundingBox())!.y - cardBox.y;
    expect(headingGap).toBeLessThan(80);
  });
});

test.describe('reduced motion (the default for these tests)', () => {
  test('no seal animates and none is marked live; moods keep their still pose', async ({ page }) => {
    // arrange
    await page.goto('/');
    const seals = page.locator('.seal');
    await expect(page.locator('.seal:visible').first()).toBeVisible();

    // act
    await page.waitForTimeout(600);
    const states = await seals.evaluateAll(els =>
      els.map(el => ({
        live: el.hasAttribute('data-live'),
        animations: el.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length,
      })),
    );

    // assert
    expect(states.length).toBeGreaterThan(2);
    for (const s of states) expect(s).toEqual({ live: false, animations: 0 });
    // the FAQ's one seal (worried) is among them, still
    await expect(page.locator('#faq .seal[data-mood=worried]')).toHaveCount(1);
  });
});

test.describe('motion on', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('the seal on screen animates; one far below the fold waits, paused, until scrolled to', async ({ page }) => {
    // arrange
    await page.goto('/');
    const active = '.seal[data-mood=idle]:visible';
    // the FAQ's seal is far below the fold at load (on a phone it sits only a screen below the Facts seal, so it is
    // checked before anything scrolls). It marks itself data-enter on mount when it starts off screen: that is the
    // sign it is hydrated, so "not live" below is a real pause, not a not-yet-mounted seal.
    const below = page.locator('#faq .seal[data-mood=worried]').first();
    await expect(below).toHaveAttribute('data-enter', '');
    // keyframe loops only: the stage's opacity fade-in (a CSS transition, src/app/motion.css) runs whenever its lazy
    // layers finish decoding, live or not, and a mobile run sometimes catches it mid-fade
    const belowBefore = await below.evaluate(el => ({
      live: el.hasAttribute('data-live'),
      running: el.getAnimations({ subtree: true }).filter(a => a instanceof CSSAnimation && a.playState === 'running')
        .length,
    }));
    // The hero and CTA use their own illustrated scenes. Exercise the shared
    // rig at its remaining Facts and FAQ placements instead.
    await page.locator(active).first().scrollIntoViewIfNeeded();
    await expect(page.locator(active).first()).toHaveAttribute('data-live', '');

    // act
    const activeRunning = await running(page, active);
    await below.scrollIntoViewIfNeeded();

    // assert
    expect(belowBefore).toEqual({ live: false, running: 0 });
    expect(activeRunning).toBeGreaterThan(0);
    await expect(below).toHaveAttribute('data-live', '');
    await expect(below).toHaveAttribute('data-enter', ''); // it was off screen at load, so it gets an entrance
  });

  test('a hidden tab pauses it, coming back resumes', async ({ page }) => {
    // arrange
    await page.goto('/');
    const seal = page.locator('.seal[data-mood=idle]:visible').first();
    await seal.scrollIntoViewIfNeeded();
    await expect(seal).toHaveAttribute('data-live', '');

    // act
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // assert
    await expect(seal).not.toHaveAttribute('data-live', '');
    const runningLoops = await seal.evaluate(
      el =>
        el
          .getAnimations({ subtree: true })
          .filter(a => a.effect?.getTiming().iterations === Infinity && a.playState === 'running').length,
    );
    expect(runningLoops).toBe(0);
    // Lazy layer decode can start an opacity transition just before the tab
    // hides. That transition (or an in-flight blink) finishes independently of
    // the CSS loops, which must already be paused above.
    await expect.poll(() => running(page, '.seal[data-mood=idle]:visible'), { timeout: 1000 }).toBe(0);

    // act: back
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // assert
    await expect(seal).toHaveAttribute('data-live', '');
  });

  test('never shifts layout: the seal box stays put while it moves, and no layout shift comes from it', async ({
    page,
  }) => {
    // arrange
    await page.addInitScript(() => {
      const w = window as unknown as { __shifts: string[] };
      w.__shifts = [];
      new PerformanceObserver(list => {
        for (const e of list.getEntries() as unknown as { sources?: { node?: Node }[] }[])
          for (const s of e.sources ?? [])
            if (s.node instanceof Element && s.node.closest('.seal')) w.__shifts.push(s.node.className.toString());
      }).observe({ type: 'layout-shift', buffered: true });
    });
    // The 404 worried loop and a queued booking confirmation's cheer exercise
    // continuous motion and the shared rig's largest squash-and-settle. Fixture 2
    // stays active across both projects; Trips tests terminate completed fixture 4.
    const cases = [
      { path: '/this-page-does-not-exist', seal: '.seal[data-mood=worried]' },
      { path: `/bookings/purchase/success?booking=${booking(2)}`, seal: '.seal[data-mood=cheer]' },
    ];
    for (const c of cases) {
      await page.goto(c.path);
      const seal = page.locator(c.seal).first();
      await seal.scrollIntoViewIfNeeded();
      await expect(seal).toHaveAttribute('data-live', '');
      // count only what happens while it moves: a web font swapping in during load reflows the whole page (the
      // fallback font differs per machine), which is the page's CLS (scripts/perf budgets), not the seal's motion
      await page.evaluate(async () => {
        await document.fonts.ready;
        (window as unknown as { __shifts: string[] }).__shifts = [];
      });
      const before = await seal.boundingBox();

      // act: let it move (entrance, settle, loops)
      await page.waitForTimeout(2200);
      const after = await seal.boundingBox();
      const shifts = await page.evaluate(() => (window as unknown as { __shifts: string[] }).__shifts);

      // assert
      for (const k of ['x', 'y', 'width', 'height'] as const)
        expect(after![k], `${c.path} ${k}`).toBeCloseTo(before![k], 1);
      expect(after!.height, c.path).toBeGreaterThan(0);
      expect(shifts, c.path).toEqual([]);
    }
  });

  test('blinks on its own (randomised, within a few seconds)', async ({ page }) => {
    // arrange
    await page.goto('/');
    const seal = page.locator('.seal[data-mood=idle]:visible').first();
    await seal.scrollIntoViewIfNeeded();
    await expect(seal).toHaveAttribute('data-live', '');

    // act: watch for a lid animation (Web Animations, started by the blink timer)
    const blinked = await seal.evaluate(
      el =>
        new Promise<boolean>(resolve => {
          const t0 = performance.now();
          const tick = () => {
            if (
              el.getAnimations({ subtree: true }).some(a => (a.effect as KeyframeEffect).target?.matches('.seal-lid'))
            )
              return resolve(true);
            if (performance.now() - t0 > 9000) return resolve(false);
            requestAnimationFrame(tick);
          };
          tick();
        }),
    );

    // assert
    expect(blinked).toBe(true);
  });

  test('a blink only selects complete poses, including between keyframes', async ({ page }) => {
    await page.goto('/');
    const seal = page.locator('.seal[data-mood=idle]:visible').first();
    await seal.scrollIntoViewIfNeeded();
    await expect(seal).toHaveAttribute('data-live', '');
    const rows = await seal.evaluate(el => {
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
      const img = el.querySelector('img.seal-layer')!;
      const blink = img.getAnimations()[0];
      blink.pause();
      const duration = Number(blink.effect!.getTiming().duration);
      return [0.12, 0.38, 0.62, 0.88].map(progress => {
        blink.currentTime = progress * duration;
        return getComputedStyle(img).objectPosition;
      });
    });
    expect(rows).toEqual(['50% 0%', '50% 50%', '50% 100%', '50% 50%']);
  });

  test('a tap gives a soft squish', async ({ page }) => {
    // arrange
    await page.goto('/');
    const seal = page.locator('.seal[data-mood=idle]:visible').first();
    await seal.scrollIntoViewIfNeeded();
    await expect(seal).toHaveAttribute('data-live', '');

    // act
    await seal.dispatchEvent('pointerdown', { pointerType: 'touch' });

    // assert
    const squish = await seal.evaluate(
      el =>
        el
          .querySelector('.seal-squish')!
          .getAnimations()
          .filter(a => a.playState === 'running').length,
    );
    expect(squish).toBe(1);
  });

  test('desktop: the head turns toward the cursor', async ({ page, isMobile }) => {
    test.skip(isMobile, 'no fine pointer on a phone');
    // arrange
    await page.goto('/');
    const seal = page.locator('.seal[data-mood=idle]:visible').first();
    await seal.scrollIntoViewIfNeeded();
    await expect(seal).toHaveAttribute('data-live', '');
    const box = (await seal.boundingBox())!;

    // act: cursor well to the left of the seal, then to the right
    await page.mouse.move(Math.max(1, box.x - 300), box.y + box.height * 0.4);
    await expect.poll(() => seal.evaluate(el => Number(el.style.getPropertyValue('--look-x')))).toBeLessThan(-0.3);
    const right = Math.min(page.viewportSize()!.width - 2, box.x + box.width + 300);
    await page.mouse.move(right, box.y + box.height * 0.4, { steps: 5 });

    // assert
    await expect.poll(() => seal.evaluate(el => Number(el.style.getPropertyValue('--look-x')))).toBeGreaterThan(0.3);
  });

  test('a booking we are still snatching shows the watchful (loading) seal', async ({ page }) => {
    // arrange / act
    await page.goto(`/bookings/${booking(2)}`);

    // assert
    await expect(page.locator('.seal').first()).toHaveAttribute('data-mood', 'loading');
  });
});

test('turning motion back on never replays an entrance over a visible seal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const seal = page.locator('#faq .seal[data-mood=worried]').first();
  await expect(seal).toHaveAttribute('data-enter', '');
  await seal.scrollIntoViewIfNeeded();
  await expect(seal).toHaveAttribute('data-live', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(seal).not.toHaveAttribute('data-enter', '');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(seal).toHaveAttribute('data-live', '');
  await expect(seal).not.toHaveAttribute('data-enter', '');
});
