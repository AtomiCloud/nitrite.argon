import { readFileSync } from 'node:fs';
import { mkdir, rename } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Motion evidence for the shared DatePicker: a screen recording (webm) and a filmstrip PNG of
 * open, month change, year change, keyboard move and pick, on desktop and phone.
 *   MOTION=1 pnpm exec playwright test --project=screens tests/e2e/date-picker.motion.screens.spec.ts
 */
test.skip(!process.env.MOTION, 'set MOTION=1');

const DIR = 'docs/screens/date-picker-v2/motion';

const views = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

for (const view of views) {
  test(`motion ${view.name}`, async ({ browser, baseURL }) => {
    await mkdir(DIR, { recursive: true });
    const context = await browser.newContext({
      baseURL,
      viewport: { width: view.width, height: view.height },
      locale: 'en-SG',
      timezoneId: 'Asia/Singapore',
      // real motion on: this is the evidence that the popover animates and the calendar updates smoothly
      reducedMotion: 'no-preference',
      recordVideo: { dir: `${DIR}/tmp-${view.name}`, size: { width: view.width, height: view.height } },
    });
    const page = await context.newPage();
    const frames: { title: string; path: string }[] = [];
    const trigger = page.getByTestId('date-picker-trigger');
    const panel = page.locator('[data-slot=date-picker-panel]');

    const shot = async (title: string) => {
      await page.waitForTimeout(450);
      const t = (await trigger.boundingBox())!;
      const p = (await panel.isVisible()) ? (await panel.boundingBox())! : null;
      const top = Math.max(0, t.y - 16);
      const bottom = p ? p.y + p.height + 16 : t.y + t.height + 16;
      const clip = {
        x: Math.max(0, Math.min(t.x, p?.x ?? t.x) - 16),
        y: top,
        width: Math.min(view.width, Math.max(t.width, p?.width ?? 0) + 64),
        height: Math.min(view.height - top, bottom - top),
      };
      const path = `${DIR}/frame-${view.name}-${frames.length + 1}.png`;
      await page.screenshot({ path, clip });
      frames.push({ title, path });
    };

    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await expect(trigger).toBeVisible();
    await shot('1 · closed: the chosen day');
    await trigger.click();
    await expect(panel).toBeVisible();
    await shot('2 · open: lands on the chosen day');
    await panel.getByRole('combobox', { name: /month/i }).selectOption({ index: 11 });
    await shot('3 · month dropdown: December → …');
    const years = panel.getByRole('combobox', { name: /year/i });
    await years.selectOption(String(Number(sgtDate(0).slice(6)) + 1));
    await shot('4 · year dropdown: next year');
    await panel.getByRole('button', { name: /previous month/i }).click();
    await shot('5 · header arrow: back one month');
    await panel.locator('td:not([data-outside]) button:not([disabled])').nth(9).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await shot('6 · keyboard: arrows move the focus ring');
    await page.keyboard.press('Enter');
    await expect(panel).toHaveCount(0);
    await shot('7 · Enter picks, popover closes, focus returns');

    await page.close();
    const video = page.video();
    if (video) await rename(await video.path(), `${DIR}/motion-${view.name}.webm`);
    await context.close();

    // filmstrip: the frames side by side
    const uri = (p: string) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
    const strip = await browser.newPage({ viewport: { width: 1600, height: 800 } });
    await strip.setContent(`<!doctype html><style>
      body{margin:0;padding:16px;background:#e9edf5;font:600 14px system-ui,sans-serif;color:#15295a;display:flex;gap:12px;align-items:flex-start;width:max-content}
      figure{margin:0;background:#fff;border-radius:10px;padding:8px;box-shadow:0 1px 4px #0003}
      figcaption{padding:2px 2px 8px;max-width:${view.name === 'phone' ? 200 : 330}px}
      img{display:block;border:1px solid #d5dbe8;border-radius:6px;width:${view.name === 'phone' ? 200 : 330}px}
    </style>${frames.map(f => `<figure><figcaption>${f.title}</figcaption><img src="${uri(f.path)}"></figure>`).join('')}`);
    await strip.screenshot({ path: `${DIR}/filmstrip-${view.name}.png`, fullPage: true });
    await strip.close();
  });
}
