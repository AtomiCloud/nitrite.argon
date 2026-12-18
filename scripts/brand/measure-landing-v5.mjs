import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
const result = {};
try {
  for (const [device, width, height] of [
    ['desktop', 1280, 900],
    ['phone', 390, 844],
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(process.env.LANDING_URL ?? 'http://localhost:3230');
    await page.evaluate(() => document.fonts.ready);
    result[device] = { viewport: [width, height], scenes: {} };
    for (const art of await page.locator('.landing-art:visible').all()) {
      await art.scrollIntoViewIfNeeded();
      const box = await art.boundingBox();
      const scene = await art.getAttribute('data-scene');
      result[device].scenes[scene] = {
        cssWidth: box.width,
        cssHeight: box.height,
        width: Math.round(box.width * 2),
        height: Math.round(box.height * 2),
      };
    }
    if (device === 'phone') {
      await page.evaluate(() => scrollTo(0, 0));
      const box = await page.getByTestId('hero-search').boundingBox();
      const navigation = page.locator('nav.fixed:visible');
      const navigationBox = (await navigation.count()) ? await navigation.boundingBox() : null;
      result[device].bottomNavigation = navigationBox;
      if (box.y < 0 || box.y + box.height + 8 > (navigationBox?.y ?? 844) || (await page.evaluate(() => scrollY)) !== 0)
        throw new Error('Phone booking fold failed');
      result[device].bookingBox = box;
      await page.screenshot({ path: 'docs/screens/landing-v5/fold-phone.png' });
    }
    await context.close();
  }
  await writeFile('design/landing-v5/display-sizes.json', JSON.stringify(result, null, 2) + '\n');
  console.log(result);
} finally {
  await browser.close();
}
