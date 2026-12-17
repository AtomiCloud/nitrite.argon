import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

/** The hero seal got bigger (BEFORE: 416px wide on desktop, 208px on a phone). Geometry only, no pixel baselines. */

const rect = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function settle(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator('[data-scene="hero"]:visible img')
    .first()
    .evaluate((el: HTMLImageElement) => el.decode());
}

const phones = [
  { width: 390, height: 844, minSeal: 320 },
  { width: 360, height: 740, minSeal: 260 },
];

for (const { width, height, minSeal } of phones) {
  test(`phone ${width}x${height}: bigger seal AND the whole booking box above the fold`, async ({ page }) => {
    // arrange + act
    await settle(page, width, height);
    const seal = await rect(page, '[data-scene="hero"]:visible');
    const box = await rect(page, '[data-testid="hero-search"]');
    const button = await rect(page, '[data-testid="hero-search"] button[type="submit"]');
    // the signed-in tab bar is fixed over the fold: the box must end above it as well
    const nav = page.getByRole('navigation', { name: /primary/i });
    const navTop = (await nav.count()) ? (await nav.boundingBox())!.y : height;
    // assert
    expect(seal.width).toBeGreaterThanOrEqual(minSeal); // before: 208
    expect(seal.width / seal.height).toBeCloseTo(1.5, 1);
    expect(seal.x).toBeGreaterThanOrEqual(0);
    expect(seal.x + seal.width).toBeLessThanOrEqual(width);
    expect(button.y + button.height).toBeLessThanOrEqual(height);
    expect(box.y + box.height + 8).toBeLessThanOrEqual(Math.min(height, navTop)); // +8: the ticket's drop shadow
    expect(seal.y + seal.height).toBeLessThanOrEqual(box.y); // art above the box, never behind it
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('desktop 1440x1000: a much larger seal that overlaps neither the headline nor the booking box', async ({
  page,
}) => {
  await settle(page, 1440, 1000);
  const seal = await rect(page, '[data-scene="hero"]:visible');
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
  [1280, 800],
  [1024, 768],
  [768, 1024],
  [640, 900],
  [390, 844],
  [320, 640],
]) {
  test(`${width}x${height}: bigger hero never scrolls the page sideways nor covers the booking box`, async ({
    page,
  }) => {
    await settle(page, width, height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const seal = await rect(page, '[data-scene="hero"]:visible');
    const box = await rect(page, '[data-testid="hero-search"]');
    expect(overlaps(seal, box)).toBe(false);
    if (await page.locator('[data-testid="hero-status-card"]:visible').count()) {
      expect(overlaps(await rect(page, '[data-testid="hero-status-card"]'), box)).toBe(false);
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
    const art = page.locator('[data-scene="hero"]:visible').first();
    const before = (await art.boundingBox())!; // box exists before the pixels do
    const image = art.locator('img');
    await expect(image).toHaveAttribute('fetchpriority', 'high');
    await expect(image).toHaveAttribute('loading', 'eager');
    await expect(image).toHaveAttribute('width', '960');
    await expect(image).toHaveAttribute('height', '640');
    await expect(image).toHaveAttribute('sizes', /\S/);
    await expect(image).toHaveAttribute('srcset', /480w, .*960w/);
    await expect(image).toHaveJSProperty('complete', true);
    expect((await art.boundingBox())!).toEqual(before);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThanOrEqual(0.1);
  });
}
