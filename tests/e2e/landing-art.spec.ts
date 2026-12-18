import { expect } from '@playwright/test';
import { test } from './coverage';

test('the complete booking box fits a 390 by 844 phone without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId('landing-scene-hero-mobile')).toBeVisible();
  const box = (await page.getByTestId('hero-search').boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  const navigation = page.locator('nav.fixed:visible');
  const navigationBox = (await navigation.count()) ? await navigation.boundingBox() : null;
  expect(box.y + box.height + 8).toBeLessThanOrEqual(navigationBox?.y ?? 844);
  const submit = page.getByTestId('hero-search').locator('button[type="submit"]');
  expect(
    await submit.evaluate(element => {
      const box = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }),
  ).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('landing illustrations load distinct responsive assets inside stable boxes', async ({ page }) => {
  await page.goto('/');
  const scenes = page.locator('.landing-art:visible');
  await expect(scenes).toHaveCount(8);
  const sources = new Set<string>();
  for (const scene of await scenes.all()) {
    await scene.scrollIntoViewIfNeeded();
    const image = scene.locator('img').first();
    const before = (await scene.boundingBox())!;
    await expect(image).toHaveJSProperty('complete', true);
    const asset = await image.evaluate((el: HTMLImageElement) => ({
      src: el.currentSrc,
      loaded: el.naturalWidth > 0,
      widths: el.srcset,
    }));
    expect(asset.loaded).toBe(true);
    expect(asset.widths).toMatch(/480w, .*(960|1008)w/);
    sources.add(asset.src);
    const after = (await scene.boundingBox())!;
    expect(after.width / after.height).toBeCloseTo(1.5, 2);
    expect(after).toEqual(before);
    expect(after.x).toBeGreaterThanOrEqual(0);
    expect(after.x + after.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await expect(scene).toHaveAttribute('aria-hidden', 'true');
  }
  expect(sources.size).toBe(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('all landing artwork stays settled when reduced motion is requested', async ({ page }) => {
  const animationRequests: string[] = [];
  page.on('request', request => {
    if (/landing-lottie\/.*\/animation\.json/.test(request.url())) animationRequests.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const scene of await page.locator('.landing-art:visible').all()) {
    await scene.scrollIntoViewIfNeeded();
    const animationNames = await scene.evaluate(el =>
      [...el.querySelectorAll('*')].map(n => getComputedStyle(n).animationName),
    );
    expect(new Set(animationNames)).toEqual(new Set(['none']));
    await expect(scene.locator('.landing-art-player svg')).toHaveCount(0);
    await expect(scene.locator('.landing-art-image')).toBeVisible();
  }
  expect(animationRequests).toEqual([]);
});

test('each landing scene has its own animation choreography', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const actors: Record<string, string> = {
    hero: 'near-flipper',
    pick: 'near-flipper',
    relax: 'body',
    watch: 'binoculars',
    catch: 'far-flipper',
    inbox: 'ticket',
    why: 'shield',
    cta: 'far-flipper',
  };
  for (const scene of await page.locator('.landing-art:visible').all()) {
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-play', 'true');
    await expect(scene).toHaveAttribute('data-lottie-state', 'playing');
    const surface = scene.locator('.landing-art-player svg');
    await expect(surface).toBeVisible();
    const action = surface.locator(`.rig-${actors[(await scene.getAttribute('data-scene'))!]}`);
    const pose = () => action.getAttribute('transform');
    const initial = await pose();
    await expect.poll(pose).not.toBe(initial);
  }
});

test('the first pass becomes a moving idle loop without replaying the entrance', async ({ page }) => {
  // arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  const json = await (await page.request.get('/brand/landing-lottie/hero/animation.json')).json();
  const restingPosition = json.layers.find((layer: { nm: string }) => layer.nm === 'body').ks.p.k;
  // act
  await expect(hero).toHaveAttribute('data-segment', 'idle', { timeout: 5000 });
  // assert: the body's entrance offset has settled, while the waving part keeps moving
  const matrix = await hero.locator('.rig-body').evaluate(element => {
    const m = (element as SVGGElement).transform.baseVal.consolidate()!.matrix;
    return [m.a, m.b, m.c, m.d, m.e, m.f];
  });
  expect(matrix.slice(0, 4)).toEqual([1, 0, 0, 1]);
  expect(matrix[4]).toBeCloseTo(restingPosition[0], 2);
  expect(matrix[5]).toBeCloseTo(restingPosition[1], 2);
  const wave = hero.locator('.rig-near-flipper');
  await expect(hero).toHaveAttribute('data-loop-range', '60:240');
  const pose = await wave.getAttribute('transform');
  await expect.poll(() => wave.getAttribute('transform')).not.toBe(pose);
});

test('Lottie pauses off screen and in hidden tabs, and stops for a changed motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
  const pose = () =>
    hero.locator('svg g[transform]').evaluateAll(groups => groups.map(g => g.getAttribute('transform')).join('|'));
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(hero).toHaveAttribute('data-lottie-state', 'paused');
  const hiddenPose = await pose();
  await page.waitForTimeout(200);
  expect(await pose()).toBe(hiddenPose);
  await page.evaluate(() => {
    delete (document as unknown as Record<string, unknown>).visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
  await page.getByTestId('step-scene-3').scrollIntoViewIfNeeded();
  await expect(hero).toHaveAttribute('data-lottie-state', 'paused');
  const outsidePose = await pose();
  await page.waitForTimeout(200);
  expect(await pose()).toBe(outsidePose);
  await hero.scrollIntoViewIfNeeded();
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hero.locator('.landing-art-player svg')).toHaveCount(0);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
});

test('an unavailable animation leaves its complete still visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/brand/landing-lottie/**/animation.json', route => route.fulfill({ status: 503, body: '' }));
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero).toHaveAttribute('data-lottie-state', 'error');
  await expect(hero.locator('.landing-art-image')).toBeVisible();
  expect(await hero.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
});

test('the newest visibility entry controls a batched observer delivery', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeObserver = IntersectionObserver;
    const deliveries = new WeakMap<Element, (ratios: number[]) => void>();
    window.IntersectionObserver = class extends NativeObserver {
      private deliver: IntersectionObserverCallback;
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(callback, options);
        this.deliver = callback;
      }
      observe(target: Element) {
        super.observe(target);
        deliveries.set(target, ratios =>
          this.deliver(
            ratios.map(intersectionRatio => ({ target, intersectionRatio }) as IntersectionObserverEntry),
            this,
          ),
        );
      }
    };
    (window as unknown as { deliverRigVisibility: (target: Element, ratios: number[]) => void }).deliverRigVisibility =
      (target, ratios) => deliveries.get(target)?.(ratios);
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
  const deliver = (ratios: number[]) =>
    hero.evaluate((target, ratios) => {
      (window as unknown as { deliverRigVisibility: (target: Element, ratios: number[]) => void }).deliverRigVisibility(
        target,
        ratios,
      );
    }, ratios);
  await deliver([0.4, 0.1]);
  await expect(hero).toHaveAttribute('data-lottie-state', 'paused');
  await deliver([0.1, 0.4]);
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
});

test('the complete poster remains visible until every sprite decodes', async ({ page }) => {
  // arrange: delay one physical body part, without delaying the poster or JSON
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  let requested = false;
  await page.route('**/brand/landing-lottie/hero/head.webp', async route => {
    requested = true;
    await gate;
    await route.continue();
  });
  try {
    // act
    await page.goto('/');
    const hero = page.locator('.landing-art[data-scene="hero"]:visible');
    await expect.poll(() => requested).toBe(true);
    // assert: a partial rig cannot replace the complete poster
    await expect(hero).toHaveAttribute('data-ready', 'false');
    await expect(hero.locator('.landing-art-image')).toBeVisible();
    release();
    await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
    // A fade is applied to the actual painted eyelid, rather than its null joint.
    await expect(hero.locator('.rig-eye-left-eyelid')).toHaveCount(1);
    // Lottie skips paint entirely while this layer's own opacity is zero.
    await expect(hero.locator('.rig-eye-left-eyelid')).toBeHidden();
  } finally {
    release();
  }
});

test('a missing physical layer keeps the still instead of revealing an incomplete seal', async ({ page }) => {
  // arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/brand/landing-lottie/hero/head.webp', route => route.fulfill({ status: 404, body: '' }));
  // act
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  // assert
  await expect(hero).toHaveAttribute('data-lottie-state', 'error');
  await expect(hero.locator('.landing-art-player svg')).toHaveCount(0);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
});

test('an SVG sprite failure after predecode still preserves the complete poster', async ({ page }) => {
  // arrange: the HTML decode succeeds; only SVG image URLs fail. A distinct URL
  // avoids the browser reusing its successfully decoded HTML image from memory.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const original = SVGElement.prototype.setAttributeNS;
    SVGElement.prototype.setAttributeNS = function (namespace, name, value) {
      if (this instanceof SVGImageElement && name === 'href' && value.endsWith('/head.webp')) value += '?paint-fail=1';
      return original.call(this, namespace, name, value);
    };
  });
  let failedRequest = false;
  await page.route('**/brand/landing-lottie/hero/head.webp?paint-fail=1', route => {
    failedRequest = true;
    return route.fulfill({ status: 404, body: '' });
  });
  // act
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  // assert
  await expect(hero).toHaveAttribute('data-lottie-state', 'error');
  expect(failedRequest).toBe(true);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
});

test('a renderer configuration failure cannot leave a registered half-loaded rig', async ({ page }) => {
  // arrange: syntactically valid JSON that the player cannot configure
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/brand/landing-lottie/hero/animation.json', async route => {
    const response = await route.fetch();
    const json = await response.json();
    json.markers = [null];
    await route.fulfill({ response, json });
  });
  // act
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  // assert: readiness has a deadline even if the player swallowed its synchronous error
  await expect(hero).toHaveAttribute('data-lottie-state', 'error', { timeout: 12000 });
  await expect(hero.locator('.landing-art-player svg')).toHaveCount(0);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
});

test('a failed constructor draw is repaired before the poster is replaced', async ({ page }) => {
  // arrange: Lottie catches its first draw error before listeners are attached
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const original = SVGElement.prototype.setAttribute;
    let injected = false;
    SVGElement.prototype.setAttribute = function (name, value) {
      if (!injected && name === 'transform' && this.classList.contains('rig-body')) {
        injected = true;
        document.documentElement.dataset.drawFault = 'injected';
        throw new Error('Injected constructor draw failure');
      }
      return original.call(this, name, value);
    };
  });
  // act
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  // assert: a fresh draw occurred under the complete still
  await expect(page.locator('html')).toHaveAttribute('data-draw-fault', 'injected');
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
  await expect(hero.locator('.rig-body')).toHaveAttribute('transform', /^matrix\(/);
});

test('a render failure falls back without freezing another registered rig', async ({ page }) => {
  // arrange: keep two instances registered in Lottie's shared RAF manager
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const original = SVGElement.prototype.setAttribute;
    SVGElement.prototype.setAttribute = function (name, value) {
      if (
        name === 'transform' &&
        document.documentElement.dataset.breakRig === 'now' &&
        this.closest('.landing-art[data-scene="hero"]')
      ) {
        document.documentElement.dataset.breakRig = 'injected';
        throw new Error('Injected active render failure');
      }
      return original.call(this, name, value);
    };
  });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  const pick = page.getByTestId('step-scene-1');
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
  await pick.scrollIntoViewIfNeeded();
  await expect(pick).toHaveAttribute('data-lottie-state', 'playing');
  await hero.scrollIntoViewIfNeeded();
  await expect(hero).toHaveAttribute('data-lottie-state', 'playing');
  // act
  await page.evaluate(() => {
    document.documentElement.dataset.breakRig = 'now';
  });
  // assert
  await expect(hero).toHaveAttribute('data-lottie-state', 'error');
  await expect(hero).toHaveAttribute('data-play', 'false');
  await expect(hero.locator('.landing-art-image')).toBeVisible();
  await pick.scrollIntoViewIfNeeded();
  await expect(pick).toHaveAttribute('data-lottie-state', 'playing');
  const pose = () =>
    pick.locator('svg g[transform]').evaluateAll(nodes => nodes.map(node => node.getAttribute('transform')).join('|'));
  const before = await pose();
  await expect.poll(pose).not.toBe(before);
  expect(errors).toEqual([]);
});

test('a motion preference change while the poster decodes cancels the animation download', async ({ page }) => {
  // arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  const animations: string[] = [];
  page.on('request', request => {
    if (/landing-lottie\/.*\/animation\.json/.test(request.url())) animations.push(request.url());
  });
  await page.route('**/brand/landing-lottie/hero/poster-*.webp', async route => {
    await gate;
    await route.continue();
  });
  try {
    // act
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const hero = page.locator('.landing-art[data-scene="hero"]:visible');
    await expect(hero).toHaveAttribute('data-lottie-state', 'loading');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    release();
    // assert
    await expect(hero.locator('img')).toHaveJSProperty('complete', true);
    await expect(hero).toHaveAttribute('data-lottie-state', 'static');
    expect(animations).toEqual([]);
    await expect(hero.locator('.landing-art-player svg')).toHaveCount(0);
  } finally {
    release();
  }
});
