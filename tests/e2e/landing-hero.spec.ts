import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { pickRadio } from './helpers';

/**
 * The hero seal got bigger (BEFORE: 416px wide on desktop, 208px on a phone). Geometry only, no pixel baselines.
 * Phones: the registered viewer's fixed tab bar is part of the fold, so the form is measured against the REAL bar
 * rect (with and without a home-indicator inset) in all three languages.
 */

type Rect = { x: number; y: number; width: number; height: number };
const rect = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const SEAL = '[data-scene="hero"]:visible';
const TAB_BAR = 'nav.fixed.inset-x-0.bottom-0';

const afterFontLayout = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    // Let the font layout paint and deliver its layout-shift entries before measuring.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });

const fontTest = test.extend<{
  delayedFonts: { waitUntilHeld: () => Promise<void>; load: () => Promise<void> };
}>({
  delayedFonts: async ({ page }, provide) => {
    let release!: () => void;
    const gate = new Promise<void>(resolve => (release = resolve));
    let requests = 0;
    await page.route(/\.woff2(?:\?|$)/, async route => {
      requests++;
      await gate;
      await route.continue();
    });
    try {
      await provide({
        waitUntilHeld: async () => {
          await expect(page.getByTestId('hero-search')).toBeVisible();
          await expect.poll(() => requests).toBeGreaterThan(0);
          await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loading');
          await page.evaluate(
            () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
          );
        },
        load: async () => {
          release();
          await afterFontLayout(page);
          expect(await page.evaluate(() => [...document.fonts].some(face => face.status === 'loaded'))).toBe(true);
        },
      });
    } finally {
      release();
      await page.unrouteAll({ behavior: 'wait' });
    }
  },
});

async function settle(
  page: Page,
  width: number,
  height: number,
  opts: { locale?: 'en' | 'ms' | 'zh'; inset?: number; baseURL?: string } = {},
) {
  await page.setViewportSize({ width, height });
  if (opts.locale) await page.context().addCookies([{ name: 'locale', value: opts.locale, url: opts.baseURL! }]);
  if (opts.inset) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 0, left: 0, right: 0, bottom: opts.inset },
    });
  }
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator(`${SEAL} img`)
    .first()
    .evaluate((el: HTMLImageElement) => el.decode());
}

const HEADER_BOTTOM = 65; // sticky site header (64px) + its 1px border

const phones = [
  { width: 390, height: 844, inset: 0, minSeal: 300 },
  { width: 390, height: 844, inset: 34, minSeal: 260 },
  { width: 360, height: 740, inset: 0, minSeal: 180 },
  { width: 360, height: 740, inset: 34, minSeal: 180 },
  { width: 430, height: 932, inset: 0, minSeal: 320 },
  { width: 430, height: 932, inset: 34, minSeal: 320 },
];

/** Does the pixel at (x, y) belong to exactly this submit button (not the tab bar, header or nothing)? */
const hitsSubmit = (page: Page, at: 'top' | 'bottom') =>
  page.locator('[data-testid="hero-search"] button[type="submit"]').evaluate((el, edge) => {
    const r = el.getBoundingClientRect();
    const y = edge === 'top' ? r.top + 2 : r.bottom - 2;
    return document.elementFromPoint(r.left + r.width / 2, y)?.closest('button[type="submit"]') === el;
  }, at);

for (const { width, height, inset, minSeal } of phones) {
  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`phone ${width}x${height} inset ${inset} ${locale}: the whole ticket and its button sit above the real tab bar`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await settle(page, width, height, { locale, inset, baseURL });
      await expect(page.locator(TAB_BAR)).toBeVisible(); // a registered viewer: the bar IS part of the fold
      const bar = (await page.locator(TAB_BAR).boundingBox())!;
      expect(bar.y + bar.height).toBeGreaterThanOrEqual(height - 1);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      const seal = await rect(page, SEAL);
      const box = await rect(page, '[data-testid="hero-search"]');
      const button = await rect(page, '[data-testid="hero-search"] button[type="submit"]');
      // assert: the ticket (+8px drop shadow) and the button are fully inside the visible band, header to bar
      expect(box.y + box.height + 8).toBeLessThanOrEqual(bar.y);
      expect(button.y + button.height).toBeLessThanOrEqual(bar.y);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(button.y).toBeGreaterThanOrEqual(HEADER_BOTTOM);
      // the top AND bottom pixel rows of the button are really that button (nothing covers it)
      expect(await hitsSubmit(page, 'top')).toBe(true);
      expect(await hitsSubmit(page, 'bottom')).toBe(true);
      expect(seal.width).toBeGreaterThanOrEqual(minSeal); // before: 208
      expect(seal.width / seal.height).toBeCloseTo(1.5, 1);
      expect(seal.x).toBeGreaterThanOrEqual(0);
      expect(seal.x + seal.width).toBeLessThanOrEqual(width);
      expect(seal.y + seal.height).toBeLessThanOrEqual(box.y); // art above the box, never behind it
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}

/** The route choices of the hero search's direction toggle (BunnyBooker's two-route toggle). */
const ROUTE_RADIOS = '[data-testid="direction-picker"] [role="radio"]';

test('phone 320x640: the complete ticket stays above navigation in both route directions', async ({ page }) => {
  await settle(page, 320, 640);
  const other = page.locator(ROUTE_RADIOS).nth(1);
  for (const reversed of [false, true]) {
    if (reversed) await pickRadio(other);
    const navigation = await rect(page, TAB_BAR);
    const ticket = await rect(page, '[data-testid="hero-search"]');
    expect(ticket.y + ticket.height + 8, reversed ? 'reversed route' : 'default route').toBeLessThanOrEqual(
      navigation.y,
    );
    expect(await hitsSubmit(page, 'top')).toBe(true);
    expect(await hitsSubmit(page, 'bottom')).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  }
});

for (const width of [320, 360, 390]) {
  test(`phone ${width}px: both route labels sit inside the ticket, one line each, both directions`, async ({
    page,
  }) => {
    await settle(page, width, 844);
    const box = await rect(page, '[data-testid="hero-search"]');
    const radios = page.locator(ROUTE_RADIOS);
    for (const swapped of [false, true]) {
      if (swapped) await pickRadio(radios.nth(1));
      const texts: Rect[] = [];
      for (const radio of await radios.all()) {
        // the text itself (a Range), not its box: the box could be wider than the words
        texts.push(
          await radio.evaluate(el => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const r = range.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height };
          }),
        );
      }
      const label = `${swapped ? 'swapped' : 'default'} at ${width}px`;
      for (const text of texts) {
        expect(text.x, label).toBeGreaterThanOrEqual(box.x + 4); // inside the ticket's left border
        expect(text.x + text.width, label).toBeLessThanOrEqual(box.x + box.width - 4); // and its right border
      }
      // the two routes never run into each other
      expect(overlaps(texts[0], texts[1]), label).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  });
}

test('phone: the seal size is continuous in the viewport height and never collapses', async ({ page }) => {
  await settle(page, 390, 900);
  const width = async (height: number) => {
    await page.setViewportSize({ width: 390, height });
    await page.waitForTimeout(60);
    return (await rect(page, SEAL)).width;
  };
  let previousHeight = 900;
  let previous = await width(previousHeight);
  for (const height of [860, 844, 800, 780, 762, 761, 760, 759, 740, 700, 640, 600, 540, 480]) {
    const current = await width(height);
    const step = previousHeight - height;
    expect(current, `${height}px tall`).toBeGreaterThanOrEqual(180); // never zero: a positive floor
    expect(current, `${height}px tall`).toBeLessThanOrEqual(previous + 0.5); // shorter screen, never a bigger seal
    // a 3:2 seal can lose at most 1.5px of width per px of height (+1px for rounding): no jump anywhere
    expect(previous - current, `${height}px tall`).toBeLessThanOrEqual(1.5 * step + 1);
    previous = current;
    previousHeight = height;
  }
  // the threshold the first review flagged: 760 -> 761 differ by about one height pixel's worth
  const at760 = await width(760);
  const at761 = await width(761);
  expect(Math.abs(at761 - at760)).toBeLessThanOrEqual(1.5 + 1);
});

test('phone 320x640: the seal keeps a floor and the page never scrolls sideways', async ({ page }) => {
  await settle(page, 320, 640);
  expect((await rect(page, SEAL)).width).toBeGreaterThanOrEqual(180);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('desktop 1440x1000: a much larger seal that overlaps neither the headline nor the booking box', async ({
  page,
}) => {
  await settle(page, 1440, 1000);
  const seal = await rect(page, SEAL);
  const box = await rect(page, '[data-testid="hero-search"]');
  const headline = await rect(page, 'h1');
  expect(seal.width).toBeGreaterThanOrEqual(560); // before: 416
  expect(seal.width / seal.height).toBeCloseTo(1.5, 1);
  expect(overlaps(seal, box)).toBe(false);
  expect(overlaps(seal, headline)).toBe(false);
  expect(seal.x + seal.width).toBeLessThanOrEqual(1440);
  expect(box.y + box.height).toBeLessThanOrEqual(1000);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const [width, height] of [
  [1440, 1000],
  [1280, 800],
  [1024, 768],
  [768, 1024],
  [640, 900],
]) {
  test(`${width}x${height}: the entire painting stays inside the screen, clear of the booking box`, async ({
    page,
  }) => {
    await settle(page, width, height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const box = await rect(page, '[data-testid="hero-search"]');
    expect(overlaps(await rect(page, SEAL), box)).toBe(false);
    const art = await rect(page, SEAL);
    expect(art.x).toBeGreaterThanOrEqual(0);
    expect(art.x + art.width).toBeLessThanOrEqual(width);
  });
}

for (const [width, height] of [
  [1440, 1000],
  [390, 844],
]) {
  test(`${width}x${height}: the hero image is the priority image in a reserved box (no layout shift)`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { cls: number }).cls = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          if (!entry.hadRecentInput) (window as unknown as { cls: number }).cls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const art = page.locator(SEAL).first();
    const before = (await art.boundingBox())!; // box exists before the pixels do
    const image = art.locator('img');
    await expect(image).toHaveAttribute('fetchpriority', 'high');
    await expect(image).toHaveAttribute('loading', 'eager');
    await expect(image).toHaveAttribute('width', '960');
    await expect(image).toHaveAttribute('height', '640');
    await expect(image).toHaveAttribute('sizes', /\S/);
    await expect(image).toHaveAttribute('srcset', /480w, .*672w, .*1008w, .*1200w/);
    await expect(image).toHaveJSProperty('complete', true);
    expect((await art.boundingBox())!).toEqual(before);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThanOrEqual(0.1);
  });
}

for (const [dpr, poster, bytes] of [
  [3, /poster-1008\.avif$/, 55_000],
  [2, /poster-672\.avif$/, 45_000],
] as const) {
  test(`DPR ${dpr} phone: the hero fetches a light poster (${poster.source.replace(/\\/g, '')})`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: dpr,
      baseURL,
    });
    const page = await context.newPage();
    const sizes = new Map<string, number>();
    page.on('response', async response => {
      if (/landing\/hero\/poster-\d+\.(?:webp|avif)/.test(response.url()))
        sizes.set(response.url(), (await response.body()).length);
    });
    await page.goto('/');
    const img = page.locator(`${SEAL} img`).first();
    await expect(img).toHaveJSProperty('complete', true);
    await img.evaluate((element: HTMLImageElement) => element.decode());
    expect(await img.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(poster);
    await expect.poll(() => [...sizes.values()].length).toBeGreaterThan(0);
    for (const [url, size] of sizes) expect(size, url).toBeLessThanOrEqual(bytes);
    await context.close();
  });
}

test('DPR 2 desktop: the larger Hero fetches its 1200w poster within the 150KB budget', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    baseURL,
  });
  try {
    const page = await context.newPage();
    let posterBytes = 0;
    page.on('response', async response => {
      if (/landing\/hero\/poster-1200\.avif$/.test(response.url())) posterBytes = (await response.body()).length;
    });
    await page.goto('/');
    const image = page.locator(`${SEAL} img`).first();
    await expect(image).toHaveJSProperty('complete', true);
    await image.evaluate((element: HTMLImageElement) => element.decode());
    expect(await image.evaluate((element: HTMLImageElement) => element.currentSrc)).toMatch(/poster-1200\.avif$/);
    await expect.poll(() => posterBytes).toBeGreaterThan(0);
    expect(posterBytes).toBeLessThanOrEqual(150_000);
  } finally {
    await context.close();
  }
});

test('short phones: sizes follow the height-capped seal (320x640 declares 192px, not 288px)', async ({ page }) => {
  await settle(page, 320, 640);
  const sizes = await page.locator(`${SEAL} img`).first().getAttribute('sizes');
  expect(sizes).toContain('(max-height: 660px) 192px');
  expect((await rect(page, SEAL)).width).toBeLessThanOrEqual(192);
});

fontTest(
  'a wider fallback font on the route labels cannot move the ticket or its submit button',
  async ({ page, delayedFonts }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await delayedFonts.waitUntilHeld();
    await delayedFonts.load();
    const layout = async () => ({
      ticket: await rect(page, '[data-testid="hero-search"]'),
      submit: await rect(page, '[data-testid="hero-search"] button[type="submit"]'),
    });
    const loaded = await layout();
    // Widen the words past the segment: "Woodlands to JB" must use two lines.
    const fallbackStyle = await page.addStyleTag({
      // Use a bundled face with identical metrics on every runner, rather than the OS's generic monospace face.
      content: `${ROUTE_RADIOS} { font-family: var(--font-geist-mono), monospace !important; letter-spacing: 0.3em; }`,
    });
    const loadedFaces = await page
      .locator(ROUTE_RADIOS)
      .first()
      .evaluate(async element => {
        const style = getComputedStyle(element);
        const faces = await document.fonts.load(
          `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
          element.textContent!,
        );
        return faces.length;
      });
    expect(loadedFaces).toBeGreaterThan(0);
    await afterFontLayout(page);
    await expect
      .poll(() =>
        page
          .locator(ROUTE_RADIOS)
          .first()
          .evaluate(element => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return new Set([...range.getClientRects()].map(rect => rect.top)).size;
          }),
      )
      .toBe(2);
    const fallback = await layout();
    // the segments (so the ticket) have a fixed height: the words wrap inside them and nothing below moves
    expect(Math.abs(fallback.ticket.height - loaded.ticket.height)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(fallback.ticket.y - loaded.ticket.y)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(fallback.submit.y - loaded.submit.y)).toBeLessThanOrEqual(0.5);
    await fallbackStyle.evaluate(element => {
      element.parentNode?.removeChild(element);
    });
    await afterFontLayout(page);
    const restored = await layout();
    expect(Math.abs(restored.ticket.y - loaded.ticket.y)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(restored.submit.y - loaded.submit.y)).toBeLessThanOrEqual(0.5);
  },
);

fontTest(
  'a late web-font swap re-wraps the copy without moving the seal or the ticket (CLS)',
  async ({ page, delayedFonts }) => {
    // Hold every web-font response until the fallback layout has actually painted.
    await page.addInitScript(() => {
      (window as unknown as { cls: number }).cls = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries() as unknown as { value: number }[])
          (window as unknown as { cls: number }).cls += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await delayedFonts.waitUntilHeld();
    const positions = async () => ({
      seal: (await rect(page, SEAL)).y,
      ticket: (await rect(page, '[data-testid="hero-search"]')).y,
    });
    const fallback = await positions();
    // Release all responses, then wait for all fonts and the resulting layout, not just the first loaded face.
    await delayedFonts.load();
    const swapped = await positions();
    // assert: the art and the ticket stay put; the page's total shift stays well under the 0.1 budget
    expect(Math.abs(swapped.seal - fallback.seal)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(swapped.ticket - fallback.ticket)).toBeLessThanOrEqual(0.5);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThanOrEqual(0.05);
  },
);
