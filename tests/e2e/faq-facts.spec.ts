import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * FAQ facts: the glossary, the status tables and the privacy answer. The chips are the app's own status chips, so the
 * labels are read from the catalog's `status.booking` (what the bookings list shows), never typed twice.
 */
const load = (l: string) =>
  JSON.parse(readFileSync(new URL(`../../src/lib/i18n/locales/${l}.json`, import.meta.url), 'utf8'));
const en = load('en');
const catalogs = { en, ms: load('ms'), zh: load('zh') } as const;
type Locale = keyof typeof catalogs;

const faq = (page: Page) => page.locator('#faq');
const question = (page: Page, id: string) => page.locator(`#${id}`);

async function openQuestion(page: Page, id: string) {
  const q = question(page, id);
  await q.locator(':scope > summary').click();
  return q;
}

async function setLocale(page: Page, baseURL: string | undefined, locale: Locale) {
  await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
}

const ALL = [
  'Pending',
  'Buying',
  'Completed',
  'Cancelled',
  'Terminated',
  'Refunded',
  'Duplicate',
  'Recovering',
  'RequireManualIntervention',
] as const;

test.describe('FAQ facts: glossary', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: every status is a table row with its real chip and one plain line`, async ({ page, baseURL }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const c = catalogs[locale];
      const g = c.landing.faq.bb.glossary;
      // act
      const q = await openQuestion(page, 'faq-glossary');
      const table = q.getByRole('table', { name: g.statusCaption });
      // assert
      await expect(q.getByTestId('faq-lead')).toHaveText(g.lead);
      await expect(table.getByRole('rowheader')).toHaveText(ALL.map(s => c.status.booking[s]));
      for (const s of ALL) {
        const row = table
          .getByRole('row')
          .filter({ has: page.getByRole('rowheader', { name: c.status.booking[s], exact: true }) });
        await expect(row).toContainText(g.status[s].replace('{hours}', '2'));
      }
      await expect(table.locator('th[scope=col]')).toHaveCount(2);
      await expect(table.locator('th[scope=row]')).toHaveCount(ALL.length);
    });
  }

  test('the chips look like the bookings list: same label, same tone classes', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-glossary');
    const table = q.getByRole('table', { name: 'Booking statuses' });
    // act
    const tones = await table.getByRole('rowheader').evaluateAll(els =>
      els.map(el => {
        const chip = el.querySelector('[data-status-chip] > span');
        return [
          el.textContent?.trim(),
          chip?.className.match(/bg-(success|warning|danger|info)-soft|bg-secondary/)?.[0],
        ];
      }),
    );
    // assert: tones follow src/features/trips/status.ts (Completed green, Cancelled/Terminated red, Pending amber …)
    expect(Object.fromEntries(tones)).toMatchObject({
      Pending: 'bg-warning-soft',
      Buying: 'bg-info-soft',
      Completed: 'bg-success-soft',
      Cancelled: 'bg-danger-soft',
      Terminated: 'bg-danger-soft',
      Refunded: 'bg-info-soft',
      Recovering: 'bg-warning-soft',
      'Requires Manual Intervention': 'bg-danger-soft',
    });
  });

  test('the words table has the priority badge, timeslot, pre-order and KTMB release', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-glossary');
    // act
    const table = q.getByRole('table', { name: 'Words we use' });
    // assert
    await expect(table.getByRole('rowheader')).toHaveText([
      /Priority queue\s*Priority/,
      'Standard queue',
      'Timeslot',
      'Pre-order',
      'KTMB release',
      'Secured',
      'Cancel',
      'Terminate',
    ]);
    await expect(table.getByRole('row').filter({ hasText: 'Pre-order' })).toContainText('KTMB has not released yet');
    await expect(table.getByRole('row').filter({ hasText: 'KTMB release' })).toContainText(
      'new batches, or seats returned after a refund',
    );
  });

  test('on a phone the rows stack into cards and the tables fit', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-glossary');
    // act
    const tables = q.getByRole('table');
    const boxes = await Promise.all([0, 1].map(i => tables.nth(i).boundingBox()));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    // assert
    for (const b of boxes) expect(b!.width).toBeLessThanOrEqual(390);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(tables.first().locator('thead')).toHaveCSS('position', 'absolute');
  });
});

test.describe('FAQ facts: change and refund answers use the real statuses', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: only Pending can cancel, only Completed can terminate (with the 2-hour cutoff)`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const c = catalogs[locale];
      const t = c.landing.faq.bb.q4.table;
      // act
      const q = await openQuestion(page, 'faq-change');
      const table = q.getByRole('table', { name: t.caption });
      const rowOf = (status: string) => table.getByRole('row').filter({ has: page.getByText(status, { exact: true }) });
      // assert
      await expect(table.getByRole('columnheader')).toHaveText([t.corner, t.cancel, t.terminate]);
      const label = (s: (typeof ALL)[number]) => c.status.booking[s];
      await expect(rowOf(label('Pending')).getByRole('cell').nth(0)).toContainText(t.yes);
      await expect(rowOf(label('Pending')).getByRole('cell').nth(1)).toContainText(t.no);
      await expect(rowOf(label('Buying')).getByRole('cell').nth(0)).toContainText(t.no);
      await expect(rowOf(label('Completed')).getByRole('cell').nth(0)).toContainText(t.no);
      await expect(rowOf(label('Completed')).getByRole('cell').nth(1)).toContainText(t.yes);
      await expect(rowOf(label('Completed')).getByRole('cell').nth(1)).toContainText(t.until.replace('{hours}', '2'));
      // the ended statuses share one row: nothing to do
      const ended = table.getByRole('row').filter({ has: page.getByText(label('Terminated'), { exact: true }) });
      for (const s of ['Cancelled', 'Terminated', 'Refunded', 'Duplicate'] as const) {
        await expect(ended.getByText(label(s), { exact: true })).toBeVisible();
      }
      await expect(ended.getByRole('cell').nth(0)).toContainText(t.no);
      await expect(ended.getByRole('cell').nth(1)).toContainText(t.no);
    });

    test(`${locale}: the refund table says what happens to money in each status`, async ({ page, baseURL }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const c = catalogs[locale];
      const q5 = c.landing.faq.bb.q5;
      // act
      const q = await openQuestion(page, 'faq-refunds');
      const table = q.getByRole('table', { name: q5.table.caption });
      // assert
      await expect(q.getByTestId('faq-lead')).toHaveText(q5.lead);
      for (const s of ['Pending', 'Terminated', 'Refunded', 'Duplicate', 'RequireManualIntervention'] as const) {
        const row = table.getByRole('row').filter({ has: page.getByText(c.status.booking[s], { exact: true }) });
        await expect(row).toContainText(q5.rows[s].label);
        await expect(row).toContainText(q5.rows[s].line);
        if (q5.rows[s].line2) await expect(row).toContainText(q5.rows[s].line2.replace('{hours}', '2'));
      }
    });
  }

  test('Terminated has our fee only; a Cancelled or Refunded booking only has a released hold, no refund wording', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-refunds');
    // act
    const row = (name: string) =>
      q.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
    // assert: money returned and a released hold are different lines
    await expect(row('Terminated')).toContainText('50% of the ticket, max SGD 5');
    await expect(row('Terminated')).toContainText('Returned to the original card once KTMB confirms the cancellation');
    await expect(row('Completed')).toContainText('Up to 2 hours before departure');
    for (const status of ['Cancelled', 'Refunded', 'Duplicate']) {
      await expect(row(status)).toContainText('Not charged');
      await expect(row(status)).toContainText('Any hold on your card is released.');
      await expect(row(status).getByRole('cell')).not.toContainText(/refund/i);
    }
    await q.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    await expect(q.getByText('We keep our termination fee', { exact: false })).toBeVisible();
    await expect(q.getByText('The priority fee is not refunded', { exact: false })).toBeVisible();
    await expect(q.getByText('refund by PayNow', { exact: false })).toBeVisible();
    expect(await q.innerText()).not.toMatch(/cancellation charge/i);
  });
});

test.describe('FAQ facts: privacy', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: the who-gets-what table is a real table and nothing says "no data is shared"`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const q7 = catalogs[locale].landing.faq.bb.q7;
      // act
      const q = await openQuestion(page, 'faq-data');
      const table = q.getByRole('table', { name: q7.table.caption });
      // assert
      await expect(q.getByTestId('faq-lead')).toHaveText(q7.lead);
      await expect(table.getByRole('columnheader')).toHaveText([q7.table.corner, q7.table.what, q7.table.why]);
      await expect(table.getByRole('rowheader')).toHaveText(['KTMB', 'Airwallex', 'AWS', 'Google', 'Cloudflare']);
      for (const p of Object.values(q7.table.parties) as { name: string; what: string; why: string }[]) {
        const row = table.getByRole('row').filter({ has: page.getByText(p.name, { exact: true }) });
        await expect(row).toContainText(p.what);
        await expect(row).toContainText(p.why);
      }
      expect(await q.innerText()).not.toMatch(/No data is shared|Tiada data dikongsi|不与(任何)?外部方共享/);
    });
  }

  test('the staff-access wording is the approved one, in short lines', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-data');
    // act
    await q.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    // assert
    await expect(q.getByText('Staff see masked details by default (e.g. LIM M** L***, E76****1B).')).toBeVisible();
    await expect(q.getByText('Full details open only when you ask us for help. We check your username.')).toBeVisible();
    await expect(q.getByText('Staff can also open them to complete your booking or a payout.')).toBeVisible();
    await expect(q.getByText('Every access is logged.', { exact: true })).toBeVisible();
    await expect(q.getByText('except where the law requires', { exact: false })).toBeVisible();
    await expect(q.getByText('once payments are settled', { exact: false }).first()).toBeVisible();
    await expect(
      q.getByText('Encrypted at rest: the database and its backups (AWS encrypted volumes and S3, Singapore region).'),
    ).toBeVisible();
  });

  test('the Privacy Policy page lists who we share with and the staff-access rule', async ({ page }) => {
    // arrange
    await page.goto('/privacy');
    // act
    const article = page.locator('article');
    // assert
    await expect(article.getByRole('heading', { name: 'WHO WE SHARE YOUR DATA WITH' })).toBeVisible();
    for (const line of [
      'KTMB: your passenger name and passport details',
      'Airwallex: your payment details',
      'Google: only if you choose to sign in with Google',
      'Cloudflare: DNS only',
    ]) {
      await expect(article.getByText(line, { exact: false })).toBeVisible();
    }
    await expect(article.getByText('We do not sell your personal data.', { exact: false })).toBeVisible();
    await expect(article.getByRole('heading', { name: 'ENCRYPTION AND STAFF ACCESS' })).toBeVisible();
    await expect(
      article.getByText(
        'Staff see masked details by default. Full details open only when you ask us for help (we check your username), or when staff need them to complete your booking or a payout. Every access is logged.',
      ),
    ).toBeVisible();
    await expect(article.getByText('except where the law requires', { exact: false })).toBeVisible();
    await expect(article.getByText('once any payments are settled', { exact: false })).toBeVisible();
    await expect(article.getByText('encrypted at rest', { exact: false }).first()).toBeVisible();
  });
});

test.describe('FAQ facts: phone ergonomics in every language', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: no sideways scroll, every link/button/summary is 44px, no text below 14px`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      for (const id of ['faq-glossary', 'faq-change', 'faq-refunds', 'faq-data']) {
        // opened by clicking the summaries, like a person (setting `open` directly caused hydration warnings)
        await question(page, id).locator(':scope > summary').click();
        const folds = question(page, id).locator('details');
        for (let k = 0; k < (await folds.count()); k++) await folds.nth(k).locator(':scope > summary').click();
      }
      // act
      const report = await page.evaluate(() => {
        const limit = window.innerWidth;
        const small: string[] = [];
        const tiny: string[] = [];
        const wide: string[] = [];
        const scope = ['faq-glossary', 'faq-change', 'faq-refunds', 'faq-data'].map(id => document.getElementById(id)!);
        for (const root of scope) {
          root.querySelectorAll('summary, button, a').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.height < 43.5 || r.width < 43.5)
              small.push(`${el.tagName} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`);
          });
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!n.textContent?.trim()) continue;
            const el = n.parentElement!;
            if (el.closest('.sr-only')) continue;
            const size = parseFloat(getComputedStyle(el).fontSize);
            if (size < 14) tiny.push(`${size}px ${n.textContent.trim().slice(0, 30)}`);
          }
          root.querySelectorAll('*').forEach(el => {
            if (el.getBoundingClientRect().right > limit + 1 && getComputedStyle(el).position !== 'absolute')
              wide.push(el.tagName);
          });
        }
        return { small, tiny, wide, over: document.documentElement.scrollWidth - window.innerWidth };
      });
      // assert
      expect(report.small).toEqual([]);
      expect(report.tiny).toEqual([]);
      expect(report.wide).toEqual([]);
      expect(report.over).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('FAQ facts: desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('the glossary is a plain two-column table with a visible header, nothing overflows', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-glossary');
    // act
    const table = q.getByRole('table', { name: 'Booking statuses' });
    // assert
    await expect(table.locator('thead')).toBeVisible();
    await expect(table.getByRole('columnheader')).toHaveText(['Status', 'What it means']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await expect(faq(page).locator('#faq-glossary')).toBeVisible();
  });
});

test.describe('FAQ facts: the policy the FAQ links to says the same rule', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: the FAQ link opens a policy with Pending-only cancel, Completed-only terminate 2 hours before, fee only`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const c = catalogs[locale];
      const q = await openQuestion(page, 'faq-change');
      // act
      await q.locator('a[href="/policy"]').click();
      await page.waitForURL('**/policy');
      const article = page.locator('article');
      // assert: the shared cancellation clause, the Pending-only wording and the 2-hour cutoff
      await expect(article.getByText(c.legal.policy.cancellationsBody)).toBeVisible();
      const text = await article.innerText();
      expect(text).toContain('2');
      expect(text).not.toMatch(/at any time|bila-bila masa|随时/);
      expect(text).not.toMatch(/cancellation charge|caj pembatalan|取消费/i);
      // the Terms say the same, termination fee only
      await page.goto('/terms');
      await expect(page.locator('article').getByText(c.legal.terms.deliveryItem3.split('__BRAND__')[0])).toBeVisible();
      expect(await page.locator('article').innerText()).not.toMatch(/cancellation charge|caj pembatalan|取消费/i);
    });
  }

  test('en: the policy says cancel only while Pending, Buying cannot be cancelled, terminate until 2 hours before', async ({
    page,
  }) => {
    // arrange
    await page.goto('/policy');
    // act
    const article = page.locator('article');
    // assert
    await expect(article.getByText('only while it is Pending', { exact: false })).toBeVisible();
    await expect(article.getByText('A booking that is Buying cannot be cancelled.', { exact: false })).toBeVisible();
    await expect(article.getByText('at least 2 hours before departure', { exact: false }).first()).toBeVisible();
    await expect(article.getByText('50% of the ticket amount, capped at SGD 5.00', { exact: false })).toBeVisible();
    await expect(article.getByText('any priority boost fee is not refunded', { exact: false })).toBeVisible();
  });
});

test.describe('FAQ facts: card-only (no wallet) policy and terms say hold released vs money returned', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  const OFF = { walletTopUp: false, walletWithdrawal: false, walletPurchase: false };

  test.beforeEach(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features: OFF } });
  });
  test.afterAll(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: {} });
  });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: the refunds FAQ link opens the card-only policy and terms: hold released, charged amount to the original card`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const c = catalogs[locale];
      const q = await openQuestion(page, 'faq-refunds');
      // act
      await q.locator('a[href="/policy"]').first().click();
      await page.waitForURL('**/policy');
      const policy = page.locator('article');
      // assert: the first-refund clause is the hold + original card one, not a bare "full refund"
      await expect(policy.getByText(c.legal.policy.ticketRefundsItem1CardOnly)).toBeVisible();
      await expect(policy.getByText(c.legal.policy.ticketRefundsItem2CardOnly)).toBeVisible();
      expect(await policy.innerText()).not.toMatch(/wallet|dompet|钱包/i);
      await page.goto('/terms');
      const terms = page.locator('article');
      await expect(terms.getByText(c.legal.terms.deliveryItem1CardOnly.split('__BRAND__')[1])).toBeVisible();
      await expect(terms.getByText(c.legal.terms.limitationsBody2CardOnly)).toBeVisible();
      await expect(terms.getByText(c.legal.terms.feesTerminationBodyCardOnly)).toBeVisible();
      expect(await terms.innerText()).not.toMatch(/wallet|dompet|钱包/i);
    });
  }

  test('en: the Q5 answers name the original card', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-refunds');
    // act
    await q.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    // assert
    await expect(q.getByText('Returned to the original card once KTMB confirms the cancellation.')).toBeVisible();
    await expect(q.getByText('money goes back to the original card you paid with', { exact: false })).toBeVisible();
    await expect(q.getByText('Refunds go to the card you paid with', { exact: false })).toBeVisible();
  });
});
