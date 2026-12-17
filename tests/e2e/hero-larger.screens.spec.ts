import { test } from './coverage';
import { mkdir } from 'node:fs/promises';

/**
 * Before/after screenshots of the landing hero (docs/screens/hero-larger/).
 *   SHOT_PHASE=before|after pnpm exec playwright test --project=screens tests/e2e/hero-larger.screens.spec.ts
 * The phone shot draws the 844px fold line so the booking box can be checked by eye.
 */
const phase = process.env.SHOT_PHASE;
test.skip(!phase, 'set SHOT_PHASE=before|after');
const DIR = 'docs/screens/hero-larger';

const sizes = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

for (const size of sizes) {
  test(`hero ${phase} ${size.name}`, async ({ page }) => {
    await mkdir(DIR, { recursive: true });
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await page
      .locator('[data-scene="hero"] img')
      .first()
      .evaluate((el: HTMLImageElement) => el.decode());
    if (size.name === 'phone') {
      await page.evaluate(() => {
        const line = document.createElement('div');
        line.setAttribute(
          'style',
          'position:absolute;left:0;right:0;top:843px;height:0;border-top:2px dashed #e11d48;z-index:99999',
        );
        const tag = document.createElement('div');
        tag.textContent = 'fold 844px';
        tag.setAttribute(
          'style',
          'position:absolute;right:4px;top:-18px;font:700 11px sans-serif;color:#e11d48;background:#fff;padding:0 4px',
        );
        line.append(tag);
        document.body.append(line);
      });
    }
    const art = page.locator('[data-scene="hero"]:visible').first();
    const box = await art.boundingBox();
    console.log(`${phase} ${size.name} seal box`, JSON.stringify(box));
    await page.screenshot({ path: `${DIR}/${phase}-${size.name}.png` });
  });
}
