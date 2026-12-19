import { test } from './coverage';
import { pickRadio } from './helpers';
import { mkdir } from 'node:fs/promises';

/**
 * Before/after screenshots of the landing hero (docs/screens/hero-larger/).
 *   SHOT_PHASE=before|after pnpm exec playwright test --project=screens tests/e2e/hero-larger.screens.spec.ts
 * Phone shots draw the 844px fold (red) and the real fixed tab bar's top edge (blue) so the booking box can be
 * checked by eye; the extra phone shots add a 34px home-indicator inset and the longest copy (Malay, 360x740).
 */
const phase = process.env.SHOT_PHASE;
test.skip(!phase, 'set SHOT_PHASE=before|after');
const DIR = 'docs/screens/hero-larger';

const shots = [
  { name: 'desktop', width: 1440, height: 1000, inset: 0, locale: 'en' },
  { name: 'phone', width: 390, height: 844, inset: 0, locale: 'en' },
  { name: 'phone-inset34', width: 390, height: 844, inset: 34, locale: 'en' },
  { name: 'phone-360x740-ms', width: 360, height: 740, inset: 0, locale: 'ms' },
  { name: 'phone-320x640-swapped', width: 320, height: 640, inset: 0, locale: 'en', swap: true },
] as const;

for (const shot of shots) {
  test(`hero ${phase} ${shot.name}`, async ({ page, baseURL }) => {
    await mkdir(DIR, { recursive: true });
    await page.setViewportSize({ width: shot.width, height: shot.height });
    await page.context().addCookies([{ name: 'locale', value: shot.locale, url: baseURL! }]);
    if (shot.inset) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', {
        insets: { top: 0, left: 0, right: 0, bottom: shot.inset },
      });
    }
    await page.goto('/');
    // the other route: the hero used to have a swap button; since the direction toggle it is the second segment
    if ('swap' in shot) await pickRadio(page.getByTestId('direction-picker').getByRole('radio').nth(1));
    await page.evaluate(() => document.fonts.ready);
    await page
      .locator('[data-scene="hero"]:visible img')
      .first()
      .evaluate((el: HTMLImageElement) => el.decode());
    if (shot.name.startsWith('phone')) {
      await page.evaluate(height => {
        const mark = (top: number, color: string, label: string) => {
          const line = document.createElement('div');
          line.setAttribute(
            'style',
            `position:fixed;left:0;right:0;top:${top}px;height:0;border-top:2px dashed ${color};z-index:99999;pointer-events:none`,
          );
          const tag = document.createElement('div');
          tag.textContent = label;
          tag.setAttribute(
            'style',
            `position:absolute;right:4px;top:-16px;font:700 11px sans-serif;color:${color};background:#fff;padding:0 4px`,
          );
          line.append(tag);
          document.body.append(line);
        };
        mark(height - 1, '#e11d48', `fold ${height}px`);
        const bar = document.querySelector('nav.fixed.bottom-0');
        if (bar) mark(bar.getBoundingClientRect().top - 1, '#2563eb', 'tab bar top');
      }, shot.height);
    }
    const box = await page.locator('[data-scene="hero"]:visible').first().boundingBox();
    console.log(`${phase} ${shot.name} seal box`, JSON.stringify(box));
    await page.screenshot({ path: `${DIR}/${phase}-${shot.name}.png` });
  });
}
