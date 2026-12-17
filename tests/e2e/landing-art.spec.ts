import { expect } from '@playwright/test';
import { test } from './coverage';

test('the complete booking box fits a 390 by 844 phone without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId('landing-scene-hero-mobile')).toBeVisible();
  const box = (await page.getByTestId('hero-search').boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height + 8).toBeLessThanOrEqual(844); // include the ticket's drop shadow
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
    expect(asset.widths).toMatch(/480w, .*960w/);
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
  await page.goto('/');
  for (const scene of await page.locator('.landing-art:visible').all()) {
    await scene.scrollIntoViewIfNeeded();
    const animationNames = await scene.evaluate(el =>
      [...el.querySelectorAll('*')].map(n => getComputedStyle(n).animationName),
    );
    expect(new Set(animationNames)).toEqual(new Set(['none']));
  }
});

test('each landing scene has its own animation choreography', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const animations = new Set<string>();
  for (const scene of await page.locator('.landing-art:visible').all()) {
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-play', 'true');
    const part = scene.locator('.landing-art-detail');
    animations.add(await part.evaluate(el => getComputedStyle(el).animationName));
    expect(await part.evaluate(el => getComputedStyle(el).animationPlayState)).toBe('running');
  }
  expect(animations.has('none')).toBe(false);
  expect(animations.size).toBe(8);
});
