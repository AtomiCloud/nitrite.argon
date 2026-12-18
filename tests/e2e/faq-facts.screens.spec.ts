import { type Locator, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { loadLazy } from './helpers';

/**
 * Screenshots for the FAQ facts + glossary PR (docs/screens/faq-facts/).
 *   FAQ_SHOTS=before|after pnpm exec playwright test --project=screens tests/e2e/faq-facts.screens.spec.ts
 *     <topic>-<phase>-<size>.png   each changed answer on its own (change-order, refunds, personal-data, glossary)
 *     <phase>-<size>.png           the whole FAQ with every question open
 *     <topic>-<phase>-<locale>-<size>.png  the same answers in ms and zh (after only)
 * Zh needs a Han font on this host: FONTCONFIG_FILE=$(bun tests/support/capture-fonts.ts)
 */
const phase = process.env.FAQ_SHOTS;
test.skip(!phase, 'set FAQ_SHOTS=before|after');

const OUT = process.env.FAQ_OUT ?? 'docs/screens/faq-facts';
const SIZES = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

/** Question summaries (English) that this PR changes or adds (the glossary does not exist before). */
const TOPICS = [
  { slug: 'how-it-works', text: /How does SnatcherSeal work/ },
  { slug: 'why-buy', text: /Why should I buy/ },
  { slug: 'check-status', text: /How can I check the purchase status/ },
  { slug: 'glossary', text: /What do the (booking )?(statuses|words)/ },
  { slug: 'change-order', text: /Can I change my order/ },
  { slug: 'refunds', text: /Are refunds allowed/ },
  { slug: 'personal-data', text: /How is my personal data handled/ },
  { slug: 'train-how', text: /How does taking train/ },
  { slug: 'timeslots', text: /What are the timeslots/ },
  { slug: 'why-train', text: /Why should I take the train/ },
] as const;

async function settle(page: Page) {
  await loadLazy(page);
  await page.evaluate(() =>
    document.querySelectorAll('body *').forEach(el => {
      const p = getComputedStyle(el).position;
      if ((p === 'fixed' || p === 'sticky') && !el.closest('#faq')) (el as HTMLElement).style.visibility = 'hidden';
    }),
  );
  await page.waitForTimeout(300);
}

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

const openAll = (page: Page, detail = true) =>
  page.evaluate(d => {
    document
      .querySelectorAll('#faq details')
      .forEach(el => ((el as HTMLDetailsElement).open = d || el.classList.contains('group')));
  }, detail);

for (const size of SIZES) {
  test.describe(`${phase} ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });

    test('each changed answer, open with More detail open', async ({ page }) => {
      await mkdir(OUT, { recursive: true });
      await page.goto('/');
      await settle(page);
      for (const t of TOPICS) {
        const q = page
          .locator('#faq details.group')
          .filter({ has: page.locator(':scope > summary', { hasText: t.text }) });
        if ((await q.count()) === 0) continue; // the glossary does not exist before
        await q.locator(':scope > summary').click();
        for (const more of await q.locator('details').all())
          await more.evaluate(el => ((el as HTMLDetailsElement).open = true));
        await page.mouse.move(0, 0);
        await page.waitForTimeout(300);
        await shotEl(page, q, `${OUT}/${t.slug}-${phase}-${size.name}.png`);
        await q.locator(':scope > summary').click();
      }
    });

    test('whole FAQ, every question open', async ({ page }) => {
      await page.goto('/');
      await settle(page);
      await openAll(page);
      await page.waitForTimeout(400);
      await page.locator('#faq').screenshot({ path: `${OUT}/${phase}-${size.name}.png` });
    });
  });
}

if (phase === 'after') {
  for (const size of SIZES) {
    test.describe(`languages ${size.name}`, () => {
      test.use({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
      for (const locale of ['ms', 'zh'] as const) {
        test(`changed answers in ${locale}`, async ({ page, baseURL }) => {
          await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
          await page.goto('/');
          await settle(page);
          for (const id of ['faq-change', 'faq-refunds', 'faq-data', 'faq-glossary']) {
            const q = page.locator(`#${id}`);
            await q.locator(':scope > summary').click();
            for (const more of await q.locator('details').all())
              await more.evaluate(el => ((el as HTMLDetailsElement).open = true));
            await page.mouse.move(0, 0);
            await page.waitForTimeout(1200);
            await shotEl(page, q, `${OUT}/${id.replace('faq-', '')}-after-${locale}-${size.name}.png`);
            await q.locator(':scope > summary').click();
          }
        });
      }

      for (const locale of ['ms', 'zh'] as const) {
        test(`whole FAQ in ${locale}`, async ({ page, baseURL }) => {
          await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
          await page.goto('/');
          await settle(page);
          await openAll(page);
          await page.waitForTimeout(1500);
          await page.locator('#faq').screenshot({ path: `${OUT}/after-${locale}-${size.name}.png` });
        });
      }

      test.describe('dark theme', () => {
        test.use({ colorScheme: 'dark' });
        test('glossary and refunds', async ({ page }) => {
          await page.goto('/');
          await settle(page);
          for (const id of ['faq-refunds', 'faq-glossary']) {
            const q = page.locator(`#${id}`);
            await q.locator(':scope > summary').click();
            // the dark shots show the More detail fold open too (opened with real clicks)
            for (const more of await q.locator('details').all()) await more.locator(':scope > summary').click();
            await page.mouse.move(0, 0);
            await page.waitForTimeout(300);
            await shotEl(page, q, `${OUT}/${id.replace('faq-', '')}-after-dark-${size.name}.png`);
            await q.locator(':scope > summary').click();
          }
        });
      });
    });
  }
}
