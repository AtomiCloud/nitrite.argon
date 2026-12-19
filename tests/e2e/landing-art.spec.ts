import { expect, type Locator } from '@playwright/test';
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
    await image.evaluate((img: HTMLImageElement) => img.decode());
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
    if (/landing\/layers\//.test(request.url())) animationRequests.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const scene of await page.locator('.landing-art:visible').all()) {
    await scene.scrollIntoViewIfNeeded();
    const animationNames = await scene.evaluate(el =>
      [...el.querySelectorAll('*')].map(n => getComputedStyle(n).animationName),
    );
    expect(new Set(animationNames)).toEqual(new Set(['none']));
    await expect(scene.locator('.landing-art-player canvas')).toHaveCount(0);
    await expect(scene.locator('.landing-art-image')).toBeVisible();
  }
  expect(animationRequests).toEqual([]);
});

function pixels(scene: Locator) {
  return scene.locator('canvas').evaluate((surface: HTMLCanvasElement) => surface.toDataURL('image/jpeg', 0.4));
}

test.describe('initial canvas size', () => {
  test.use({ deviceScaleFactor: 1 });

  test('a 300px painting replaces the browser default 300×150 bitmap', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.addStyleTag({ content: '.landing-art-player { width: 300px; height: 200px; }' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const canvas = page.locator('[data-scene="hero"]:visible canvas');
    await expect(canvas).toHaveJSProperty('width', 300);
    await expect(canvas).toHaveJSProperty('height', 200);
  });
});

test('each painting animates only after its layers have decoded', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const scenes = page.locator('.landing-art:visible');
  await expect(scenes).toHaveCount(8);
  for (const scene of await scenes.all()) {
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-motion', 'playing');
    await expect(scene.locator('canvas')).toBeVisible();
    const initial = await pixels(scene);
    await expect.poll(async () => (await pixels(scene)) !== initial).toBe(true);
  }
});

test('The painting pauses off screen and in hidden tabs, and stops for a changed motion preference', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  const pose = () => pixels(hero);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(hero).toHaveAttribute('data-motion', 'paused');
  const hiddenPose = await pose();
  await page.waitForTimeout(200);
  expect(await pose()).toBe(hiddenPose);
  await page.evaluate(() => {
    delete (document as unknown as Record<string, unknown>).visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  await page.getByTestId('step-scene-3').scrollIntoViewIfNeeded();
  await expect(hero).toHaveAttribute('data-motion', 'paused');
  const outsidePose = await pose();
  await page.waitForTimeout(200);
  expect(await pose()).toBe(outsidePose);
  await hero.scrollIntoViewIfNeeded();
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hero.locator('.landing-art-player canvas')).toHaveCount(0);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
  await expect(hero).toHaveAttribute('data-motion', 'static');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  await expect(hero.locator('canvas')).toBeVisible();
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
    (
      window as unknown as { deliverSceneVisibility: (target: Element, ratios: number[]) => void }
    ).deliverSceneVisibility = (target, ratios) => deliveries.get(target)?.(ratios);
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  const deliver = (ratios: number[]) =>
    hero.evaluate((target, ratios) => {
      (
        window as unknown as { deliverSceneVisibility: (target: Element, ratios: number[]) => void }
      ).deliverSceneVisibility(target, ratios);
    }, ratios);
  await deliver([0.4, 0.1]);
  await expect(hero).toHaveAttribute('data-motion', 'paused');
  await deliver([0.1, 0.4]);
  await expect(hero).toHaveAttribute('data-motion', 'playing');
});

test('the complete poster remains visible until every layer decodes', async ({ page }) => {
  // arrange: delay the whole seal without delaying the poster
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  let requested = false;
  await page.route('**/brand/landing/layers/seal-v2.avif', async route => {
    requested = true;
    await gate;
    await route.continue();
  });
  try {
    // act
    await page.goto('/');
    const hero = page.locator('.landing-art[data-scene="hero"]:visible');
    await expect.poll(() => requested).toBe(true);
    // assert: a partial painting cannot replace the complete poster
    await expect(hero).toHaveAttribute('data-ready', 'false');
    await expect(hero.locator('.landing-art-image')).toBeVisible();
    release();
    await expect(hero).toHaveAttribute('data-motion', 'playing');
    await expect(hero.locator('canvas')).toBeVisible();
  } finally {
    release();
  }
});

test('a missing physical layer keeps the still instead of revealing an incomplete seal', async ({ page }) => {
  // arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/brand/landing/layers/seal-v2.avif', route => route.fulfill({ status: 404, body: '' }));
  // act
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  // assert
  await expect(hero).toHaveAttribute('data-motion', 'error', { timeout: 15000 });
  await expect(hero.locator('.landing-art-player canvas')).toHaveCount(0);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
});

test('a render failure falls back to the poster and leaves other paintings running', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  await hero.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    canvas.getContext('2d')!.drawImage = () => {
      throw new Error('Injected paint error');
    };
  });
  await expect(hero).toHaveAttribute('data-motion', 'error', { timeout: 15000 });
  await expect(hero.locator('canvas')).toHaveCount(0);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
  const pick = page.getByTestId('step-scene-1');
  await pick.scrollIntoViewIfNeeded();
  await expect(pick).toHaveAttribute('data-motion', 'playing');
  const initial = await pixels(pick);
  await expect.poll(async () => (await pixels(pick)) !== initial).toBe(true);
  expect(errors).toEqual([]);
});

test('a failed first draw never reveals an empty canvas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: Parameters<typeof draw>
    ) {
      if (args[0] instanceof HTMLImageElement && args[0].src.endsWith('/sky-v2.avif'))
        throw new Error('Injected image error');
      draw.apply(this, args);
    } as typeof draw;
  });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero).toHaveAttribute('data-motion', 'error', { timeout: 15000 });
  await expect(hero.locator('canvas')).toHaveCount(0);
  await expect(hero.locator('.landing-art-image')).toBeVisible();
});

test('holding the hero poster prevents motion before load', async ({ page }) => {
  // arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  const animations: string[] = [];
  page.on('request', request => {
    if (/landing\/layers\//.test(request.url())) animations.push(request.url());
  });
  await page.route('**/brand/landing/hero/poster-*', async route => {
    await gate;
    await route.continue();
  });
  try {
    // act
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const hero = page.locator('.landing-art[data-scene="hero"]:visible');
    await expect(hero).toHaveAttribute('data-motion', 'static');
    expect(await page.evaluate(() => document.readyState)).not.toBe('complete');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    release();
    // assert
    await expect(hero.locator('img')).toHaveJSProperty('complete', true);
    await expect(hero).toHaveAttribute('data-motion', 'static');
    expect(animations).toEqual([]);
    await expect(hero.locator('.landing-art-player canvas')).toHaveCount(0);
  } finally {
    release();
  }
});

test('the hero waits for idle after load and distant posters wait for a scroll', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const idle = window.requestIdleCallback.bind(window);
    window.requestIdleCallback = (callback, options) =>
      idle(deadline => {
        if (document.documentElement.hasAttribute('data-idle-released')) callback(deadline);
        else window.addEventListener('release-idle', () => callback(deadline), { once: true });
      }, options);
  });
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/brand/landing/')) requests.push(request.url());
  });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  const far = page.getByTestId('step-scene-5');
  await expect(page.getByTestId('step-scene-1').locator('img')).toBeVisible();
  await expect(far.locator('img')).toHaveCount(0);
  await page.waitForTimeout(650);
  expect(requests.some(url => url.includes('/layers/') || url.includes('/inbox/'))).toBe(false);
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-idle-released', '');
    window.dispatchEvent(new Event('release-idle'));
  });
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  await far.scrollIntoViewIfNeeded();
  await expect(far.locator('img')).toHaveAttribute('srcset', /poster-v2-1088/);
});

for (const mode of ['saveData', 'slow-2g', '2g', '3g']) {
  test(`keeps the poster on ${mode} and responds to connection changes`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(mode => {
      const connection = Object.assign(new EventTarget(), {
        saveData: mode === 'saveData',
        effectiveType: mode === 'saveData' ? '4g' : mode,
      });
      Object.defineProperty(navigator, 'connection', { value: connection });
    }, mode);
    const layers: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/landing/layers/')) layers.push(request.url());
    });
    await page.goto('/');
    const hero = page.locator('.landing-art[data-scene="hero"]:visible');
    await hero.locator('img').evaluate((image: HTMLImageElement) => image.decode());
    await page.waitForTimeout(800);
    expect(layers).toEqual([]);
    await expect(hero).toHaveAttribute('data-motion', 'static');
    const change = (effectiveType: string) =>
      page.evaluate(type => {
        const connection = (navigator as Navigator & { connection: EventTarget }).connection;
        Object.assign(connection, { saveData: false, effectiveType: type });
        connection.dispatchEvent(new Event('change'));
      }, effectiveType);
    await change('4g');
    await expect(hero).toHaveAttribute('data-motion', 'playing');
    await change('3g');
    await expect(hero.locator('canvas')).toHaveCount(0);
    await expect(hero.locator('img')).toBeVisible();
  });
}

test('a motion preference change during poster decode cancels the layer download', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      if (this.classList.contains('landing-art-image')) {
        this.dataset.decoding = 'true';
        await new Promise<void>(resolve => window.addEventListener('resume-decode', () => resolve(), { once: true }));
      }
      return decode.call(this);
    };
  });
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/landing/layers/')) requests.push(request.url());
  });
  await page.goto('/');
  const hero = page.locator('.landing-art[data-scene="hero"]:visible');
  await expect(hero.locator('img')).toHaveAttribute('data-decoding', 'true');
  await expect(hero).toHaveAttribute('data-motion', 'loading');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hero).toHaveAttribute('data-motion', 'static');
  await page.evaluate(() => window.dispatchEvent(new Event('resume-decode')));
  await expect(hero.locator('img')).toBeVisible();
  await page.waitForTimeout(250);
  expect(requests).toEqual([]);
});
