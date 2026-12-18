import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The ADHD / dyslexia bar, measured on what the browser really renders at 390x844 (not on character counts):
 * every question exists, the nested "More detail" folds start shut, every bold lead is at most two lines, every
 * block of text (inline children included) is short, and meaningful copy is 16px. Disclosures are opened with real
 * clicks. Lines are counted with Range.getClientRects() once the web fonts have loaded. Runs in English, Malay and
 * Chinese (Chinese needs a Han system font, see tests/support/capture-fonts.ts).
 *
 * The only copy allowed under 16px: the shared booking-status chip and Priority badge (`[data-status-chip]`, the
 * same component as the bookings list) and the chart's hour ticks (`[data-chart-tick]`). Money outcome pills
 * ("Not charged", "Money is safe" …) are copy and must be 16px.
 */
const QUESTION_COUNT = 12; // 11 originals + the glossary; the success-rate question stays owner-gated off (claims.ts)
const MAX_LEAD_LINES = 2;
const MAX_BLOCK_LINES = 3;
const MIN_FONT_PX = 16;

type Locale = 'en' | 'ms' | 'zh';

async function load(page: Page, baseURL: string | undefined, locale: Locale) {
  await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#faq').scrollIntoViewIfNeeded();
}

/** Open every question, and optionally every nested More detail, the way a person does: by clicking the summary. */
async function open(page: Page, folds: boolean) {
  const questions = page.locator('#faq details.group');
  const n = await questions.count();
  for (let i = 0; i < n; i++) {
    const q = questions.nth(i);
    await q.locator(':scope > summary').click();
    await expect(q).toHaveAttribute('open', '');
    if (folds) {
      const nested = q.locator('details');
      for (let k = 0; k < (await nested.count()); k++) {
        await nested.nth(k).locator(':scope > summary').click();
        await expect(nested.nth(k)).toHaveAttribute('open', '');
      }
    }
  }
}

/**
 * Every block of rendered text in the FAQ: the nearest non-inline ancestor of each text node, with all its inline
 * descendants (bold, links, chips' text …) counted as ONE block. Reports its line count (distinct line tops among the
 * client rects of its text) and the smallest font among its text.
 */
const BLOCKS = `(() => {
  const blocks = new Map();
  const walker = document.createTreeWalker(document.querySelector('#faq'), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el.closest('details.group') || el.closest('.sr-only, [data-chart-tick]')) continue;
    // a shut fold is not on screen (its summary still is)
    const shut = el.closest('details:not([open])');
    if (shut && !el.closest('summary')) continue;
    let block = el;
    while (block && getComputedStyle(block).display === 'inline') block = block.parentElement;
    if (!block) continue;
    const entry = blocks.get(block) ?? { text: '', tops: new Set(), minPx: 99, exempt: true, summary: !!block.closest('summary') };
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) entry.tops.add(Math.round(r.top / 4));
    entry.text += n.textContent.trim() + ' ';
    const px = parseFloat(getComputedStyle(el).fontSize);
    const status = !!el.closest('[data-status-chip]');
    if (!status) entry.exempt = false;
    if (!status) entry.minPx = Math.min(entry.minPx, px);
    blocks.set(block, entry);
  }
  return [...blocks.values()].map(e => ({ text: e.text.trim().slice(0, 44), lines: e.tops.size, minPx: e.minPx, summary: e.summary }));
})()`;

type Block = { text: string; lines: number; minPx: number; summary: boolean };

test.describe('FAQ readability at 390 x 844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test.describe(locale, () => {
      test('all questions are there, closed, and their More detail folds start shut when opened', async ({
        page,
        baseURL,
      }) => {
        // arrange
        await load(page, baseURL, locale);
        // act
        const closed = await page.locator('#faq details[open]').count();
        await open(page, false);
        const shut = await page.locator('#faq details.group details[open]').count();
        // assert
        await expect(page.locator('#faq details.group')).toHaveCount(QUESTION_COUNT);
        expect(closed).toBe(0);
        expect(shut).toBe(0);
        expect(await page.locator('#faq details.group details').count()).toBeGreaterThan(5);
        // a missing translation shows its key path instead of copy
        expect(await page.locator('#faq').innerText()).not.toMatch(/landing\.faq|bb\.q\d/);
      });

      test(`every bold lead is at most ${MAX_LEAD_LINES} lines`, async ({ page, baseURL }) => {
        // arrange
        await load(page, baseURL, locale);
        await open(page, false);
        // act
        const leads = (await page.evaluate(
          `(() => { const range = document.createRange();
            return [...document.querySelectorAll('#faq [data-testid=faq-lead]')].map(el => {
              const tops = new Set(); range.selectNodeContents(el);
              for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) tops.add(Math.round(r.top / 4));
              return [el.textContent.trim().slice(0, 50), tops.size]; }); })()`,
        )) as [string, number][];
        // assert
        expect(leads).toHaveLength(QUESTION_COUNT);
        expect(leads.filter(([, lines]) => lines > MAX_LEAD_LINES)).toEqual([]);
      });

      for (const folds of [false, true]) {
        test(`no wall of text and nothing under ${MIN_FONT_PX}px, More detail ${folds ? 'open' : 'shut'}`, async ({
          page,
          baseURL,
        }) => {
          // arrange
          await load(page, baseURL, locale);
          await open(page, folds);
          // act
          const blocks = (await page.evaluate(BLOCKS)) as Block[];
          // assert: disclosure summaries count too (a question may take 3 lines, a block of copy 3)
          const long = blocks.filter(b => b.lines > MAX_BLOCK_LINES).map(b => `${b.lines} lines: ${b.text}`);
          const small = blocks.filter(b => b.minPx < MIN_FONT_PX).map(b => `${b.minPx}px: ${b.text}`);
          expect(blocks.length).toBeGreaterThan(80);
          expect(long).toEqual([]);
          expect(small).toEqual([]);
        });
      }
    });
  }
});
