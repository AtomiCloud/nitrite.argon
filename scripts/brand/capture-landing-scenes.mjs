// Run against the unchanged base before editing, then again after the art change.
// PW_CHROMIUM_PATH=/path/to/chrome bun scripts/brand/capture-landing-scenes.mjs before
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const phase = process.argv[2] ?? 'after';
if (!['before', 'after'].includes(phase)) throw new Error('Expected before or after');
const destination = 'docs/screens/landing-v3';
await mkdir(destination, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH,
});
const scenes = [
  ['hero', 'main > section:first-child'],
  ...[1, 2, 3, 4, 5].map(n => [`step${n}`, `[data-testid="how-step-${n}"]`]),
  ['why', 'section[aria-labelledby="why-title"]'],
  ['cta', 'section[aria-labelledby="cta-title"]'],
];
try {
  for (const [device, width, height] of [
    ['desktop', 1280, 900],
    ['phone', 390, 844],
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(process.env.LANDING_URL ?? 'http://localhost:3210', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    if (device === 'phone') {
      await page.screenshot({ path: `${destination}/${phase}-fold-phone.png` });
    }
    for (const [name, selector] of scenes) {
      const scene = page.locator(selector);
      await scene.scrollIntoViewIfNeeded();
      await scene.locator('img:visible').evaluateAll(images => Promise.all(images.map(i => i.decode())));
      // Capture the document region from the top of the page so a sticky header
      // cannot cover the illustration when the region is taller than the viewport.
      const box = await scene.boundingBox();
      const scrollY = await page.evaluate(() => window.scrollY);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: `${destination}/${phase}-${name}-${device}.png`,
        fullPage: true,
        clip: { x: box.x, y: box.y + scrollY, width: box.width, height: box.height },
      });
    }
    await context.close();
  }
  if (phase === 'after') {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'no-preference',
      recordVideo: { dir: `${destination}/recording`, size: { width: 1280, height: 800 } },
    });
    const page = await context.newPage();
    await page.goto(process.env.LANDING_URL ?? 'http://localhost:3210', { waitUntil: 'networkidle' });
    for (const n of [1, 2, 3, 4, 5]) {
      await page.getByTestId(`how-step-${n}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(6500);
    }
    const video = page.video();
    await context.close();
    await video.saveAs(`${destination}/steps.webm`);
    await video.delete();
  }
} finally {
  await browser.close();
}
