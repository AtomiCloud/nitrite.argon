import { expect, type Locator, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm } from 'node:fs/promises';
import { test } from './coverage';
import { loadLazy } from './helpers';

/**
 * FAQ screenshots for the FAQ-visual PR (docs/screens/faq-visual/).
 *   FAQ_SHOTS=before|after pnpm exec playwright test --project=screens tests/e2e/faq-visual.screens.spec.ts
 *     <phase>-<size>.png            the whole FAQ, every question open ("More detail" shut)
 *     <phase>-closed-<size>.png     the whole FAQ, every question shut
 *     <phase>-dark-<size>.png       the same, dark theme
 *     qNN-<slug>-<phase>-<size>.png each question on its own
 *     state-*-after-<size>.png      interactive states (toggle both ways, More detail open, focus ring)
 *     after-ms|zh-<size>.png        other languages. This host has no Han font: give the browser one at the OS level
 *                                   FONTCONFIG_FILE=$(bun tests/support/capture-fonts.ts) (see that file); no CSS is injected
 *   FAQ_RECORD=1 ...               phone recordings (.webm) of the interactive bits, motion on
 *   FAQ_COMPARE=1 ...              BB | before | after composites (needs BB shots in bb-<size>.png)
 * Motion stays off (config default) for stills so before and after compare like with like.
 */
const phase = process.env.FAQ_SHOTS;
const record = !!process.env.FAQ_RECORD;
const compare = !!process.env.FAQ_COMPARE;
test.skip(!phase && !record && !compare, 'set FAQ_SHOTS=before|after, FAQ_RECORD=1 or FAQ_COMPARE=1');

const OUT = process.env.FAQ_OUT ?? 'docs/screens/faq-visual';
const SIZES = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

/** One slug per question, in page order (the same order before and after). */
const QUESTIONS = [
  'how-it-works',
  'why-buy',
  'check-status',
  'change-order',
  'refunds',
  'preorders',
  'personal-data',
  'train-how',
  'timeslots',
  'gates',
  'why-train',
] as const;

async function settle(page: Page) {
  await loadLazy(page);
  // the sticky top bar and bottom tab bar would be burnt into element screenshots: hide them
  await page.evaluate(() =>
    document.querySelectorAll('body *').forEach(el => {
      const p = getComputedStyle(el).position;
      if ((p === 'fixed' || p === 'sticky') && !el.closest('#faq')) (el as HTMLElement).style.visibility = 'hidden';
    }),
  );
  await page.waitForTimeout(300);
}

const setTop = (page: Page, open: boolean, nested = false) =>
  page.evaluate(
    ([o, n]) =>
      document
        .querySelectorAll('#faq details')
        .forEach(d => ((d as HTMLDetailsElement).open = d.classList.contains('group') ? o : o && n)),
    [open, nested] as const,
  );

/** Screenshot of an element with a little air around it (clipped to the page), so shadows are not cut off. */
async function shotEl(page: Page, el: Locator, path: string, pad = 12) {
  const box = (await el.boundingBox())!;
  const y = await page.evaluate(() => window.scrollY);
  const vw = page.viewportSize()!.width;
  const x = Math.max(0, box.x - pad);
  await page.screenshot({
    path,
    fullPage: true,
    clip: {
      x,
      y: Math.max(0, box.y + y - pad),
      width: Math.min(vw - x, box.width + pad * 2),
      height: box.height + pad * 2,
    },
  });
}

const questions = (page: Page) => page.locator('#faq details.group');
const toggleOf = (q: Locator, label: string) => q.getByRole('button', { name: label, exact: true });

if (phase) {
  for (const size of SIZES) {
    test.describe(`${phase} ${size.name}`, () => {
      test.use({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });

      test('whole FAQ section, every question open', async ({ page }) => {
        await mkdir(OUT, { recursive: true });
        await page.goto('/');
        await settle(page);
        await setTop(page, true);
        await page.waitForTimeout(400);
        await page.locator('#faq').screenshot({ path: `${OUT}/${phase}-${size.name}.png` });
        await setTop(page, false);
        await page.waitForTimeout(200);
        await page.locator('#faq').screenshot({ path: `${OUT}/${phase}-closed-${size.name}.png` });
      });

      test('each question on its own', async ({ page }) => {
        await page.goto('/');
        await settle(page);
        const details = questions(page);
        expect(await details.count()).toBe(QUESTIONS.length);
        for (const [i, slug] of QUESTIONS.entries()) {
          const d = details.nth(i);
          await d.locator(':scope > summary').click();
          await page.mouse.move(0, 0);
          await page.waitForTimeout(250);
          await shotEl(page, d, `${OUT}/q${String(i + 1).padStart(2, '0')}-${slug}-${phase}-${size.name}.png`);
          await d.locator(':scope > summary').click();
        }
      });

      test.describe('dark theme', () => {
        test.use({ colorScheme: 'dark' });
        test('whole FAQ section, every question open', async ({ page }) => {
          await page.goto('/');
          await settle(page);
          await setTop(page, true);
          await page.waitForTimeout(400);
          await page.locator('#faq').screenshot({ path: `${OUT}/${phase}-dark-${size.name}.png` });
          for (const i of [1, 3, 6, 10]) {
            const d = questions(page).nth(i);
            await shotEl(
              page,
              d,
              `${OUT}/dark-q${String(i + 1).padStart(2, '0')}-${QUESTIONS[i]}-${phase}-${size.name}.png`,
            );
          }
        });
      });
    });
  }
}

if (phase === 'after') {
  for (const size of SIZES) {
    test.describe(`states ${size.name}`, () => {
      test.use({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });

      test('toggle both ways, More detail open, focus ring', async ({ page }) => {
        await page.goto('/');
        await settle(page);
        const d = questions(page);
        // the toggle, both ways
        const q4 = d.nth(3);
        await q4.locator(':scope > summary').click();
        await page.mouse.move(0, 0);
        await page.waitForTimeout(250);
        await shotEl(page, q4, `${OUT}/state-toggle-unsecured-after-${size.name}.png`);
        await toggleOf(q4, 'Secured').click();
        await page.mouse.move(0, 0);
        await page.waitForTimeout(350);
        await shotEl(page, q4, `${OUT}/state-toggle-secured-after-${size.name}.png`);
        // keyboard focus ring on the toggle
        await toggleOf(q4, 'Not secured yet').focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await shotEl(page, q4, `${OUT}/state-toggle-focus-after-${size.name}.png`);
        await q4.locator(':scope > summary').click();
        // More detail open (how it works, personal data, refunds)
        for (const [i, name] of [
          [0, 'how-it-works'],
          [3, 'change-order'],
        ] as const) {
          const q = d.nth(i);
          await q.locator(':scope > summary').click();
          await q.locator('details').locator(':scope > summary').click();
          await page.mouse.move(0, 0);
          await page.waitForTimeout(250);
          await shotEl(page, q, `${OUT}/state-more-detail-${name}-after-${size.name}.png`);
          await q.locator(':scope > summary').click();
        }
      });

      test.describe('dark theme', () => {
        test.use({ colorScheme: 'dark' });
        test('toggle both ways', async ({ page }) => {
          await page.goto('/');
          await settle(page);
          const q4 = questions(page).nth(3);
          await q4.locator(':scope > summary').click();
          await page.mouse.move(0, 0);
          await page.waitForTimeout(250);
          await shotEl(page, q4, `${OUT}/state-toggle-unsecured-dark-after-${size.name}.png`);
          await toggleOf(q4, 'Secured').click();
          await page.mouse.move(0, 0);
          await page.waitForTimeout(350);
          await shotEl(page, q4, `${OUT}/state-toggle-secured-dark-after-${size.name}.png`);
        });
      });

      for (const locale of ['ms', 'zh'] as const) {
        test(`whole FAQ in ${locale}`, async ({ page, baseURL }) => {
          await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
          await page.goto('/');
          await settle(page);
          await setTop(page, true);
          await page.waitForTimeout(1500);
          await page.locator('#faq').screenshot({ path: `${OUT}/after-${locale}-${size.name}.png` });
        });
      }
    });
  }
}

if (record) {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  /** Record one clip: `act` drives the page while the video runs. */
  const clip = async (
    browser: import('@playwright/test').Browser,
    baseURL: string,
    name: string,
    act: (page: Page) => Promise<void>,
  ) => {
    const size = { width: 390, height: 844 };
    const dir = `test-results/faq-video-${name}`;
    await rm(dir, { recursive: true, force: true });
    await mkdir(OUT, { recursive: true });
    const context = await browser.newContext({
      baseURL,
      viewport: size,
      deviceScaleFactor: 1,
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'no-preference',
      locale: 'en-SG',
      timezoneId: 'Asia/Singapore',
      recordVideo: { dir, size },
    });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await act(page);
    await context.close();
    const [file] = await readdir(dir);
    await rename(`${dir}/${file}`, `${OUT}/${name}.webm`);
  };

  const tap = async (page: Page, el: Locator) => {
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await el.tap();
    await page.waitForTimeout(700);
  };

  test('phone: charged-vs-refunded toggle', async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    await clip(browser, baseURL!, 'phone-toggle', async page => {
      const q = questions(page).nth(3);
      await q.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await q.locator(':scope > summary').tap();
      await page.waitForTimeout(900);
      for (const label of ['Secured', 'Not secured yet', 'Secured', 'Not secured yet']) {
        await tap(page, toggleOf(q, label));
        await page.waitForTimeout(700);
      }
      await tap(page, q.locator('details').locator(':scope > summary'));
      await page.waitForTimeout(900);
    });
  });

  test('phone: tour of the FAQ (flow, queue example, timeline, rails, tables)', async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    await clip(browser, baseURL!, 'phone-tour', async page => {
      for (const i of [0, 1, 4, 7, 8, 9, 10]) {
        const q = questions(page).nth(i);
        await q.scrollIntoViewIfNeeded();
        await page.waitForTimeout(500);
        await q.locator(':scope > summary').tap();
        await page.waitForTimeout(900);
        // slow scroll through the opened answer
        const box = (await q.boundingBox())!;
        const steps = Math.max(1, Math.ceil(box.height / 500));
        for (let s = 0; s < steps; s++) {
          await page.mouse.wheel(0, 500);
          await page.waitForTimeout(450);
        }
        await q.locator(':scope > summary').scrollIntoViewIfNeeded();
        await q.locator(':scope > summary').tap();
        await page.waitForTimeout(500);
      }
    });
  });
}

const BB_URL = process.env.FAQ_BB_URL;
if (compare && BB_URL) {
  /** BunnyBooker's FAQ (running from bb-reference on FAQ_BB_URL): closed, and each question opened on its own. */
  for (const size of SIZES) {
    test(`BB FAQ ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const context = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        locale: 'en-SG',
      });
      const page = await context.newPage();
      await page.goto(BB_URL, { waitUntil: 'networkidle' });
      await loadLazy(page);
      await page.evaluate(() =>
        document.querySelectorAll('body *').forEach(el => {
          const p = getComputedStyle(el).position;
          if ((p === 'fixed' || p === 'sticky') && !el.closest('[aria-labelledby=faq-section]'))
            (el as HTMLElement).style.visibility = 'hidden';
        }),
      );
      const section = page.locator('section[aria-labelledby=faq-section]');
      await section.scrollIntoViewIfNeeded();
      await section.screenshot({ path: `${OUT}/bb-closed-${size.name}.png` });
      const triggers = section.locator('button[data-accordion-trigger]');
      // BB has the success-rate question (8th) that ours keeps owner-gated off
      const map = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11];
      expect(await triggers.count()).toBeGreaterThanOrEqual(12);
      for (const [i, slug] of QUESTIONS.entries()) {
        const trigger = triggers.nth(map[i]);
        await trigger.click();
        await page.waitForTimeout(500);
        const item = trigger.locator('xpath=ancestor::*[@data-accordion-item][1]');
        await shotEl(page, item, `${OUT}/q${String(i + 1).padStart(2, '0')}-${slug}-bb-${size.name}.png`);
        await trigger.click();
        await page.waitForTimeout(300);
      }
      await context.close();
    });
  }
}

if (compare) {
  const shotsOf = async (
    page: Page,
    size: 'desktop' | 'phone',
    base: (k: string) => string,
    out: string,
    label = {},
  ) => {
    const cols = (
      [
        ['bb', 'BunnyBooker (reference)'],
        ['before', 'Before'],
        ['after', 'After'],
      ] as const
    ).filter(([k]) => existsSync(base(k)));
    const imgs = await Promise.all(cols.map(([k]) => readFile(base(k))));
    const colW = size === 'desktop' ? 560 : 300;
    await page.setViewportSize({ width: 1800, height: 900 });
    await page.setContent(
      `<style>body{margin:0;background:#15295A;font:700 15px system-ui;color:#FFFDF9}
        .row{display:flex;gap:14px;padding:14px;width:max-content;align-items:flex-start}
        figure{margin:0;width:${colW}px}
        .shot{overflow:hidden;border-radius:10px;background:#fff}
        img{width:100%;display:block}
        figcaption{margin:0 0 8px}</style>
        <div class="row">${cols
          .map(
            ([k, l], i) =>
              `<figure><figcaption>${(label as Record<string, string>)[k] ?? l}</figcaption><div class="shot"><img src="data:image/png;base64,${imgs[i].toString('base64')}"></div></figure>`,
          )
          .join('')}</div>`,
    );
    await page.waitForTimeout(500);
    await page.locator('.row').screenshot({ path: out });
  };

  /** The whole open FAQ on a phone as a filmstrip: the tall screenshot cut into side-by-side columns. */
  test('filmstrip', async ({ page }) => {
    test.setTimeout(120_000);
    for (const k of ['before', 'after'] as const) {
      const file = `${OUT}/${k}-phone.png`;
      if (!existsSync(file)) continue;
      const img = (await readFile(file)).toString('base64');
      const heightPx = Number(readFileSync(file).readUInt32BE(20)); // PNG height, at 390px wide
      const scale = 300 / 390;
      const colH = 1500;
      const n = Math.ceil((heightPx * scale) / colH);
      await page.setViewportSize({ width: 1800, height: 1200 });
      const cols = Array.from(
        { length: n },
        (_, i) => `<div class="col"><img style="margin-top:-${i * colH}px" src="data:image/png;base64,${img}"></div>`,
      ).join('');
      await page.setContent(
        `<style>body{margin:0;background:#15295A;font:700 16px system-ui;color:#FFFDF9}
          .wrap{padding:14px;width:max-content}
          .row{display:flex;gap:14px}
          .col{width:300px;height:${colH}px;overflow:hidden;border-radius:6px;background:#fff}
          .col img{width:300px;display:block}
          h2{margin:0 0 10px;font-size:18px}</style>
          <div class="wrap"><h2>${k === 'before' ? 'Before (PR 47)' : 'After'}: the whole FAQ on a phone, every question open</h2>
          <div class="row">${cols}</div></div>`,
      );
      await page.waitForTimeout(600);
      await page.locator('.wrap').screenshot({ path: `${OUT}/filmstrip-${k}-phone.png` });
    }
  });
  /** BB | before | after: the whole FAQ (shut and open) and every question. */
  test('comparisons', async ({ page }) => {
    test.setTimeout(300_000);
    for (const size of ['desktop', 'phone'] as const) {
      await shotsOf(page, size, k => `${OUT}/${k}-closed-${size}.png`, `${OUT}/compare-closed-${size}.png`);
      await shotsOf(
        page,
        size,
        k => (k === 'bb' ? `${OUT}/bb-closed-${size}.png` : `${OUT}/${k}-${size}.png`),
        `${OUT}/compare-open-${size}.png`,
        {
          bb: 'BunnyBooker (answers hidden in accordions)',
          before: 'Before (every question open)',
          after: 'After (every question open)',
        },
      );
      for (const [i, slug] of QUESTIONS.entries()) {
        const q = `q${String(i + 1).padStart(2, '0')}-${slug}`;
        await shotsOf(page, size, k => `${OUT}/${q}-${k}-${size}.png`, `${OUT}/compare-${q}-${size}.png`);
      }
    }
  });
}
