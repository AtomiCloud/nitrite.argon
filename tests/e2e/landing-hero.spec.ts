import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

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

const phones = [
  { width: 390, height: 844, inset: 0, minSeal: 300 },
  { width: 390, height: 844, inset: 34, minSeal: 260 },
  { width: 360, height: 740, inset: 0, minSeal: 180 },
  { width: 360, height: 740, inset: 34, minSeal: 180, reachOnly: ['ms'] }, // too short for Malay's 3-line copy: scroll
  { width: 430, height: 932, inset: 34, minSeal: 320 },
];

for (const { width, height, inset, minSeal, reachOnly = [] } of phones as {
  width: number;
  height: number;
  inset: number;
  minSeal: number;
  reachOnly?: string[];
}[]) {
  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`phone ${width}x${height} inset ${inset} ${locale}: the whole ticket and its button sit above the real tab bar`, async ({
      page,
      baseURL,
    }) => {
      // arrange + act
      await settle(page, width, height, { locale, inset, baseURL });
      const scrolls = reachOnly.includes(locale);
      if (scrolls) await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const seal = await rect(page, SEAL);
      const box = await rect(page, '[data-testid="hero-search"]');
      const button = await rect(page, '[data-testid="hero-search"] button[type="submit"]');
      await expect(page.locator(TAB_BAR)).toBeVisible(); // a registered viewer: the bar IS part of the fold
      const bar = (await page.locator(TAB_BAR).boundingBox())!;
      expect(bar.y + bar.height).toBeGreaterThanOrEqual(height - 1);
      // assert: the bar's top, not the viewport bottom, is the fold. +8: the ticket's drop shadow
      expect(box.y + box.height + 8).toBeLessThanOrEqual(bar.y);
      expect(button.y + button.height).toBeLessThanOrEqual(bar.y);
      // and the bottom pixel of the button is really the button, not the bar over it
      const hit = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('button[type="submit"]') !== null,
        [button.x + button.width / 2, button.y + button.height - 2],
      );
      expect(hit).toBe(true);
      // the swap button sits between the two stations and must not cover either name
      const swap = await rect(page, '[data-testid="hero-search"] button[aria-label]');
      for (const id of ['hero-from', 'hero-to']) {
        const name = await page.getByTestId(id).evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const r = range.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        });
        expect(overlaps(name, swap), id).toBe(false);
      }
      expect(seal.width).toBeGreaterThanOrEqual(minSeal); // before: 208
      expect(seal.width / seal.height).toBeCloseTo(1.5, 1);
      expect(seal.x).toBeGreaterThanOrEqual(0);
      expect(seal.x + seal.width).toBeLessThanOrEqual(width);
      if (!scrolls) expect(seal.y + seal.height).toBeLessThanOrEqual(box.y); // art above the box, never behind it
      if (!scrolls) expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}

test('phone: the seal size is continuous in the viewport height and never collapses', async ({ page }) => {
  await settle(page, 390, 900);
  const width = async (height: number) => {
    await page.setViewportSize({ width: 390, height });
    await page.waitForTimeout(60);
    return (await rect(page, SEAL)).width;
  };
  let previous = await width(900);
  for (const height of [860, 844, 800, 780, 762, 761, 760, 759, 740, 700, 640, 600, 540, 480]) {
    const current = await width(height);
    expect(current, `${height}px tall`).toBeGreaterThanOrEqual(180); // never zero: a positive floor
    expect(current, `${height}px tall`).toBeLessThanOrEqual(previous + 0.5); // shorter screen, never a bigger seal
    expect(previous - current, `${height}px tall`).toBeLessThanOrEqual(2 * 1.5 * 100); // no jump at any breakpoint
    previous = current;
  }
  // the threshold the review flagged: 760 -> 761
  const at760 = await width(760);
  const at761 = await width(761);
  expect(Math.abs(at761 - at760)).toBeLessThanOrEqual(3);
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
  const card = await rect(page, '[data-testid="hero-status-card"]');
  expect(seal.width).toBeGreaterThanOrEqual(560); // before: 416
  expect(seal.width / seal.height).toBeCloseTo(1.5, 1);
  expect(overlaps(seal, box)).toBe(false);
  expect(overlaps(seal, headline)).toBe(false);
  expect(overlaps(card, box)).toBe(false); // the floating status card too
  expect(overlaps(card, headline)).toBe(false);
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
  test(`${width}x${height}: stickers and the status card stay inside the screen, clear of the booking box`, async ({
    page,
  }) => {
    await settle(page, width, height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const box = await rect(page, '[data-testid="hero-search"]');
    expect(overlaps(await rect(page, SEAL), box)).toBe(false);
    expect(overlaps(await rect(page, '[data-testid="hero-status-card"]'), box)).toBe(false);
    // rotated bounds: the section clips overflow, so scrollWidth alone would hide a cut-off sticker
    for (const sticker of [page.getByText('SG ⇄ JB').first(), page.getByText('Pre-orders open').first()]) {
      const b = (await sticker.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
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
    await expect(image).toHaveAttribute('srcset', /480w, .*672w, .*960w/);
    await expect(image).toHaveJSProperty('complete', true);
    expect((await art.boundingBox())!).toEqual(before);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThanOrEqual(0.1);
  });
}

test('the hero picks the 672w poster for a 336px seal on a 2x phone (not the 960w)', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, baseURL });
  const page = await context.newPage();
  await page.goto('/');
  const img = page.locator(`${SEAL} img`).first();
  await expect(img).toHaveJSProperty('complete', true);
  expect(await img.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(/poster-672\.webp$/);
  await context.close();
});
