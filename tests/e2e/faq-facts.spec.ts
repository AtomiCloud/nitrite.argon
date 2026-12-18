import { expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * FAQ facts: the status answer, the change and refund answers and the privacy answer, checked against the catalogs in
 * every language. The chips are the app's own status chips, so the labels are read from the catalog's
 * `status.booking` (what the bookings list shows), never typed twice.
 */
const load = (l: string) =>
  JSON.parse(readFileSync(new URL(`../../src/lib/i18n/locales/${l}.json`, import.meta.url), 'utf8'));
const en = load('en');
const catalogs = { en, ms: load('ms'), zh: load('zh') } as const;
type Locale = keyof typeof catalogs;

const question = (page: Page, id: string) => page.locator(`#${id}`);
const row = (q: Locator, statuses: string) => q.locator(`[data-testid=status-row][data-statuses="${statuses}"]`);
const hours = (s: string) => s.replace('{hours}', '2');

async function openQuestion(page: Page, id: string) {
  const q = question(page, id);
  await q.locator(':scope > summary').click();
  return q;
}

async function setLocale(page: Page, baseURL: string | undefined, locale: Locale) {
  await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
}

const PATH = {
  usual: ['Pending', 'Buying', 'Completed'],
  ended: ['Cancelled', 'Terminated', 'Refunded', 'Duplicate'],
  rare: ['Recovering', 'RequireManualIntervention'],
} as const;
const ALL = [...PATH.usual, ...PATH.ended, ...PATH.rare];

test.describe('FAQ facts: what each status means', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: every status shows its real chip and its one plain line, in path order`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const c = catalogs[locale];
      const s = c.landing.faq.bb.statuses;
      // act
      const q = await openQuestion(page, 'faq-statuses');
      // assert
      await expect(q.getByTestId('faq-lead')).toHaveText(s.lead);
      await expect(q.getByRole('heading', { level: 4 })).toHaveText([s.groups.usual, s.groups.ended, s.groups.rare]);
      await expect(q.locator('[data-status-chip]')).toHaveText(ALL.map(st => c.status.booking[st]));
      const usual = q.getByTestId('status-usual').getByRole('listitem');
      for (const [i, st] of PATH.usual.entries()) await expect(usual.nth(i)).toContainText(s.status[st]);
      for (const part of ['ended', 'rare'] as const) {
        const rows = q.getByTestId(`status-${part}`).getByTestId('term-row');
        for (const [i, st] of PATH[part].entries()) {
          await expect(rows.nth(i).locator('dt')).toHaveText(c.status.booking[st]);
          await expect(rows.nth(i).locator('dd')).toHaveText(hours(s.status[st]));
        }
      }
    });
  }

  test('the chips look like the bookings list: same label, same tone classes', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-statuses');
    // act
    const tones = await q.locator('[data-status-chip]').evaluateAll(els =>
      els.map(el => {
        const chip = el.querySelector(':scope > span');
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

  test('the words answer has the priority badge, timeslot, pre-order and KTMB release', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-words');
    // act
    const rows = q.getByTestId('term-row');
    // assert
    await expect(rows.filter({ hasText: 'Pre-order' })).toContainText('KTMB has not released yet');
    await expect(rows.filter({ hasText: 'KTMB release' })).toContainText(
      'new batches, or seats returned after a refund',
    );
    await expect(rows.filter({ hasText: 'Priority queue' }).locator('[data-status-chip]')).toBeVisible();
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
      const b = c.landing.faq.bb.q4.byStatus;
      const label = (s: (typeof ALL)[number]) => c.status.booking[s];
      // act
      const q = await openQuestion(page, 'faq-change');
      const list = q.getByRole('list', { name: b.title });
      // assert
      await expect(list.getByTestId('status-row')).toHaveCount(4);
      await expect(row(q, 'Pending')).toContainText(b.pending);
      await expect(row(q, 'Pending')).toContainText(b.pendingQueue);
      await expect(row(q, 'Pending')).toContainText(b.pendingAgain);
      await expect(row(q, 'Completed')).toContainText(hours(b.completed));
      const working = row(q, 'Buying Recovering RequireManualIntervention');
      await expect(working.locator('[data-status-chip]')).toHaveText(
        (['Buying', 'Recovering', 'RequireManualIntervention'] as const).map(label),
      );
      await expect(working).toContainText(b.working);
      // the ended statuses share one row: nothing to do
      const ended = row(q, 'Cancelled Terminated Refunded Duplicate');
      await expect(ended.locator('[data-status-chip]')).toHaveText(PATH.ended.map(label));
      await expect(ended).toContainText(b.ended);
    });

    test(`${locale}: the refund answer says what happens to money at each moment`, async ({ page, baseURL }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const c = catalogs[locale];
      const q5 = c.landing.faq.bb.q5;
      // act
      const q = await openQuestion(page, 'faq-refunds');
      // assert
      await expect(q.getByTestId('faq-lead')).toHaveText(q5.lead);
      const rows: [string, keyof typeof q5.rows][] = [
        ['Pending', 'Pending'],
        ['Buying', 'Buying'],
        ['Completed', 'Completed'],
        ['Terminated', 'Terminated'],
        ['Cancelled Refunded Duplicate', 'ended'],
        ['RequireManualIntervention', 'RequireManualIntervention'],
      ];
      for (const [statuses, key] of rows) {
        const r = row(q, statuses);
        const copy = q5.rows[key] as { label: string; line: string; line2?: string };
        await expect(r.getByTestId('status-outcome')).toHaveText(copy.label);
        await expect(r).toContainText(hours(copy.line));
        if (copy.line2) await expect(r).toContainText(hours(copy.line2));
      }
      await expect(q.getByTestId('money-good').getByRole('listitem')).toHaveText(
        [1, 2, 3, 4, 5, 6].map(n => q5.good[`g${n}` as keyof typeof q5.good]),
      );
    });
  }

  test('Terminated has our fee only; a Cancelled, Refunded or Duplicate booking only has a released hold', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await openQuestion(page, 'faq-refunds');
    // act
    const ended = row(q, 'Cancelled Refunded Duplicate');
    // assert: money returned and a released hold are different lines
    await expect(row(q, 'Terminated')).toContainText('50% of the ticket, max SGD 5');
    await expect(row(q, 'Terminated')).toContainText(
      'Returned to the original card once KTMB confirms the cancellation',
    );
    await expect(row(q, 'Completed')).toContainText('Up to 2 hours before departure');
    await expect(ended.getByTestId('status-outcome')).toHaveText('Not charged');
    await expect(ended).toContainText('Any hold on your card is released.');
    // the words under the chips (the chip itself says "Refunded") never promise a refund
    for (const text of await ended.locator('p').allInnerTexts()) expect(text).not.toMatch(/refund/i);
    await expect(q.getByText('The priority fee is not refunded', { exact: false })).toBeVisible();
    await expect(q.getByText('refund by PayNow', { exact: false })).toBeVisible();
    expect(await q.innerText()).not.toMatch(/cancellation charge/i);
  });
});

test.describe('FAQ facts: privacy', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: the who-gets-what list names every party, what and why, and nothing says "no data is shared"`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const q7 = catalogs[locale].landing.faq.bb.q7;
      // act
      const q = await openQuestion(page, 'faq-data');
      const promises = q.getByRole('list', { name: q7.promisesLabel });
      const parties = q.getByTestId('data-who').getByTestId('term-row');
      // assert
      await expect(q.getByTestId('faq-lead')).toHaveText(q7.lead);
      await expect(promises.getByRole('listitem')).toHaveCount(5);
      await expect(q.getByTestId('data-who').getByRole('heading')).toHaveText(q7.who.title);
      await expect(parties.locator('dt')).toHaveText([
        'KTMB',
        'Airwallex',
        'AWS',
        'Google Fonts',
        'Google',
        'Cloudflare',
        'Lark',
        q7.who.parties.partners.name,
      ]);
      for (const [i, p] of (Object.values(q7.who.parties) as { name: string; what: string; why: string }[]).entries()) {
        await expect(parties.nth(i).locator('dd')).toHaveText([p.what, p.why]);
      }
      expect(await q.innerText()).not.toMatch(/No data is shared|Tiada data dikongsi|不与(任何)?外部方共享/);
    });
  }

  test('the staff-access wording is the approved one, in short lines, on screen without a second tap', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    // act
    const q = await openQuestion(page, 'faq-data');
    // assert
    await expect(q.getByText('Staff see masked details by default. Every access is logged.')).toBeVisible();
    await expect(q.getByTestId('masked-samples')).toContainText('LIM M** L***');
    await expect(q.getByText('Full details open only when you ask us for help. We check your username.')).toBeVisible();
    await expect(q.getByText('Staff can also open them to complete your booking or a payout.')).toBeVisible();
    await expect(q.getByText('unless the law requires', { exact: false })).toBeVisible();
    await expect(q.getByText('including your sign-in account', { exact: false }).first()).toBeVisible();
    await expect(q.getByText('once payments are settled', { exact: false })).toHaveCount(0);
    await expect(
      q.getByText('Encrypted at rest: the database and its backups (AWS encrypted volumes and S3, Singapore region).'),
    ).toBeVisible();
    await expect(q.getByText('DNS only: our web address')).toBeVisible();
    await expect(q.getByText('Your sign-in, only if you choose Google')).toBeVisible();
  });

  test('the Privacy Policy page lists who we share with and the staff-access rule', async ({ page }) => {
    // arrange
    await page.goto('/privacy');
    // act
    const article = page.locator('article');
    // assert
    await expect(article.getByRole('heading', { name: 'WHO WE SHARE YOUR DATA WITH' })).toBeVisible();
    for (const line of [
      "KTMB (a Malaysian company): each passenger's full name, gender, passport number and passport expiry date",
      "Airwallex: your card details, which you type on Airwallex's own page",
      'Google Fonts: your IP address and browser type when the sign-in page loads',
      'Google sign-in: only if you choose to sign in with Google',
      'Cloudflare: DNS only',
      'Lark (our email provider): emails you send us',
      'Partners running a contest, promotion or offer you choose to join',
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
    await expect(
      article.getByText(
        'When you delete your account, we delete your personal details, including your sign-in account.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();
    await expect(article.getByText('Backups are cleared within 30 days.', { exact: false })).toBeVisible();
    await expect(article.getByText('once any payments are settled', { exact: false })).toHaveCount(0);
    await expect(article.getByText(/antivirus|privacy filters/)).toHaveCount(0);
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
      const ids = ['faq-statuses', 'faq-words', 'faq-change', 'faq-refunds', 'faq-data'];
      // opened by clicking the summaries, like a person (setting `open` directly caused hydration warnings)
      for (const id of ids) await question(page, id).locator(':scope > summary').click();
      // act
      const report = await page.evaluate(ids => {
        const limit = window.innerWidth;
        const small: string[] = [];
        const tiny: string[] = [];
        const wide: string[] = [];
        for (const root of ids.map(id => document.getElementById(id)!)) {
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
      }, ids);
      // assert
      expect(report.small).toEqual([]);
      expect(report.tiny).toEqual([]);
      expect(report.wide).toEqual([]);
      expect(report.over).toBeLessThanOrEqual(0);
    });
  }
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

  test('en: the Q5 answer names the original card', async ({ page }) => {
    // arrange
    await page.goto('/');
    // act
    const q = await openQuestion(page, 'faq-refunds');
    // assert
    await expect(q.getByText('Returned to the original card once KTMB confirms the cancellation.')).toBeVisible();
    await expect(q.getByText('Refunds go to the card you paid with', { exact: false })).toBeVisible();
  });
});
