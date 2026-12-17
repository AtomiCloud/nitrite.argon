import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The ADHD / dyslexia bar, measured on what the browser really renders at 390x844 (not on character counts):
 * every question exists, the nested "More detail" folds start shut, every bold lead is at most two lines, every
 * block of text is short, and meaningful copy is 16px. Lines are counted with Range.getClientRects() once the web
 * fonts have loaded. Runs in English, Malay and Chinese (Chinese needs a Han system font, see tests/support/capture-fonts.ts).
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

const openQuestions = (page: Page) =>
  page.evaluate(() =>
    document.querySelectorAll('#faq details.group').forEach(d => ((d as HTMLDetailsElement).open = true)),
  );

const openFolds = (page: Page) =>
  page.evaluate(() =>
    document.querySelectorAll('#faq details.group details').forEach(d => ((d as HTMLDetailsElement).open = true)),
  );

/** Rendered line count of an element's own text: distinct line tops among the client rects of its text nodes. */
const MEASURE = `
  (el) => {
    const range = document.createRange();
    const tops = new Set();
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) tops.add(Math.round(r.top / 4));
    }
    return tops.size;
  }`;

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
        await openQuestions(page);
        const shut = await page.locator('#faq details.group details[open]').count();
        // assert
        await expect(page.locator('#faq details.group')).toHaveCount(QUESTION_COUNT);
        expect(closed).toBe(0);
        // a missing translation shows its key path instead of copy
        expect(await page.locator('#faq').innerText()).not.toMatch(/landing\.faq|bb\.q\d/);
        expect(shut).toBe(0);
        expect(await page.locator('#faq details.group details').count()).toBeGreaterThan(5);
      });

      test(`every bold lead is at most ${MAX_LEAD_LINES} lines`, async ({ page, baseURL }) => {
        // arrange
        await load(page, baseURL, locale);
        await openQuestions(page);
        // act
        const leads = await page.evaluate(
          `(() => { const measure = ${MEASURE};
            return [...document.querySelectorAll('#faq [data-testid=faq-lead]')].map(el => [el.textContent.trim().slice(0, 50), measure(el)]); })()`,
        );
        // assert
        expect(leads).toHaveLength(QUESTION_COUNT);
        expect((leads as [string, number][]).filter(([, lines]) => lines > MAX_LEAD_LINES)).toEqual([]);
      });

      for (const folds of [false, true]) {
        test(`no wall of text and nothing under ${MIN_FONT_PX}px, More detail ${folds ? 'open' : 'shut'}`, async ({
          page,
          baseURL,
        }) => {
          // arrange
          await load(page, baseURL, locale);
          await openQuestions(page);
          if (folds) await openFolds(page);
          // act
          const report = (await page.evaluate(
            `(() => {
              const measure = ${MEASURE};
              const long = [], small = [];
              const walker = document.createTreeWalker(document.querySelector('#faq'), NodeFilter.SHOW_ELEMENT);
              for (let el = walker.nextNode(); el; el = walker.nextNode()) {
                if (!el.closest('details.group')) continue;
                const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
                if (own.length === 0) continue;
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue; // folded away
                if (el.closest('.sr-only, [data-chart-tick]') || el.matches('summary, summary *')) continue;
                if (el.closest('details:not([open])') && !el.closest('summary')) continue; // a shut fold
                const text = own.map(n => n.textContent.trim()).join(' ').slice(0, 40);
                const lines = measure(el);
                if (lines > ${MAX_BLOCK_LINES}) long.push(lines + ' lines: ' + text);
                // chips and badges are labels, not copy: the real status chip is 12-14px by design
                const px = parseFloat(getComputedStyle(el).fontSize);
                if (px < ${MIN_FONT_PX} && !el.closest('[class*="rounded-full"]')) small.push(px + 'px: ' + text);
              }
              return { long, small };
            })()`,
          )) as { long: string[]; small: string[] };
          // assert
          expect(report.long).toEqual([]);
          expect(report.small).toEqual([]);
        });
      }
    });
  }
});
