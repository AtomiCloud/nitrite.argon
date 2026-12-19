import { type Locator, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { loadLazy } from './helpers';

/**
 * Screenshots for the FAQ structure PR (docs/screens/faq-structure/, plan in docs/faq-structure.md).
 *   FAQ_SHOTS=before|after pnpm exec playwright test --project=screens tests/e2e/faq-structure.screens.spec.ts
 *     <topic>-<phase>-<size>.png          each answer on its own, open
 *     <phase>-<size>.png                  the whole FAQ with every question open
 *     <phase>-closed-<size>.png           the whole FAQ as it first shows (groups, questions shut)
 *     <topic>-<phase>-<locale>-<size>.png the busiest answers in ms and zh (after only)
 * Zh needs a Han font on this host: FONTCONFIG_FILE=$(bun tests/support/capture-fonts.ts)
 */
const phase = process.env.FAQ_SHOTS;
test.skip(!phase, 'set FAQ_SHOTS=before|after');

const OUT = process.env.FAQ_OUT ?? 'docs/screens/faq-structure';
const SIZES = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

/** Question summaries (English). The old glossary question covered statuses and words in one answer. */
const TOPICS = [
  { slug: 'how-it-works', text: /How does SnatcherSeal work/ },
  { slug: 'why-buy', text: /Why should I buy/ },
  { slug: 'timeslots', text: /What are the timeslots/ },
  { slug: 'why-train', text: /Why should I take the train/ },
  { slug: 'check-status', text: /How can I check the purchase status/ },
  { slug: 'glossary', text: /What do the booking statuses and words mean/ },
  { slug: 'statuses', text: /What does my booking status mean/ },
  { slug: 'words', text: /What do the words we use mean/ },
  { slug: 'change-order', text: /Can I change my order/ },
  { slug: 'train-how', text: /How does taking train/ },
  { slug: 'gates', text: /When do the gates close/ },
  { slug: 'refunds', text: /When do I get my money back/ },
  { slug: 'personal-data', text: /How is my personal data handled/ },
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

/** Every disclosure open (the old FAQ had a nested "More detail" in most answers: those open too). */
const openAll = (page: Page) =>
  page.evaluate(() =>
    document.querySelectorAll('#faq details').forEach(el => ((el as HTMLDetailsElement).open = true)),
  );

for (const size of SIZES) {
  test.describe(`${phase} ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });

    test('each answer, open', async ({ page }) => {
      await mkdir(OUT, { recursive: true });
      await page.goto('/');
      await settle(page);
      for (const t of TOPICS) {
        const q = page
          .locator('#faq details.group')
          .filter({ has: page.locator(':scope > summary', { hasText: t.text }) });
        if ((await q.count()) === 0) continue; // a question only one phase has
        await q.locator(':scope > summary').click();
        for (const more of await q.locator('details').all())
          await more.evaluate(el => ((el as HTMLDetailsElement).open = true));
        await page.mouse.move(0, 0);
        await page.waitForTimeout(300);
        await shotEl(page, q, `${OUT}/${t.slug}-${phase}-${size.name}.png`);
        await q.locator(':scope > summary').click();
      }
    });

    test('whole FAQ, closed and with every question open', async ({ page }) => {
      await page.goto('/');
      await settle(page);
      await page.locator('#faq').screenshot({ path: `${OUT}/${phase}-closed-${size.name}.png` });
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
        test(`busiest answers and the closed FAQ in ${locale}`, async ({ page, baseURL }) => {
          await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
          await page.goto('/');
          await settle(page);
          await page.waitForTimeout(1200);
          await page.locator('#faq').screenshot({ path: `${OUT}/after-closed-${locale}-${size.name}.png` });
          for (const id of ['faq-change', 'faq-refunds', 'faq-statuses', 'faq-data']) {
            const q = page.locator(`#${id}`);
            await q.locator(':scope > summary').click();
            await page.mouse.move(0, 0);
            await page.waitForTimeout(600);
            await shotEl(page, q, `${OUT}/${id.replace('faq-', '')}-after-${locale}-${size.name}.png`);
            await q.locator(':scope > summary').click();
          }
        });
      }

      test.describe('dark theme', () => {
        test.use({ colorScheme: 'dark' });
        test('statuses and refunds', async ({ page }) => {
          await page.goto('/');
          await settle(page);
          for (const id of ['faq-refunds', 'faq-statuses']) {
            const q = page.locator(`#${id}`);
            await q.locator(':scope > summary').click();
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
