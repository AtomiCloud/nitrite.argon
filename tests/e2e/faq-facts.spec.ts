import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { test } from './coverage';
import { ZINC_URL } from './ports';

const load = (l: string) =>
  JSON.parse(readFileSync(new URL(`../../src/lib/i18n/locales/${l}.json`, import.meta.url), 'utf8'));
const en = load('en');
const catalogs = { en, ms: load('ms'), zh: load('zh') } as const;
type Locale = keyof typeof catalogs;

const question = (page: Page, id: string) => page.locator(`#${id}`);
const hours = (s: string) => s.replace('{hours}', '2');

async function openQuestion(page: Page, id: string) {
  const q = question(page, id);
  await q.locator(':scope > summary').click();
  return q;
}

async function setLocale(page: Page, baseURL: string | undefined, locale: Locale) {
  await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
}

test.describe('FAQ facts: outcomes, choices and refunds', () => {
  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: each order outcome has an explanation`, async ({ page, baseURL }) => {
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const q = await openQuestion(page, 'faq-statuses');
      const copy = catalogs[locale].landing.faq.bb.statuses;
      await expect(q.getByTestId('faq-lead')).toHaveText(copy.lead);
      for (const { title, line } of Object.values(copy.items) as { title: string; line: string }[]) {
        const item = q.getByTestId('term-row').filter({ has: page.getByText(title, { exact: true }) });
        await expect(item.locator('dd')).toHaveText(line);
      }
      await expect(q.locator('[data-statuses]')).toHaveCount(0);
    });
    test(`${locale}: the two options explain the deadline and queue position`, async ({ page, baseURL }) => {
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const q = await openQuestion(page, 'faq-change');
      const b = catalogs[locale].landing.faq.bb.q4;
      await expect(q.locator('h4')).toHaveText([b.before, b.after]);
      for (const line of [b.beforeRule, b.queue, b.again, b.afterRule, b.working, b.ended])
        await expect(q).toContainText(hours(line));
    });
    test(`${locale}: hold, payment and refund stay distinct`, async ({ page, baseURL }) => {
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const q = await openQuestion(page, 'faq-refunds');
      const copy = catalogs[locale].landing.faq.bb.q5;
      const rows = q.locator('ol > li');
      await expect(rows).toHaveCount(3);
      for (const [i, key] of ['none', 'paid', 'refund'].entries()) {
        const r = copy.rows[key];
        await expect(rows.nth(i).locator('h4')).toHaveText(r.label);
        await expect(rows.nth(i).locator('p')).toHaveText([hours(r.line), hours(r.line2)]);
      }
      await expect(q.getByTestId('money-good').getByRole('listitem')).toHaveText(Object.values(copy.good) as string[]);
    });
  }
});

test.describe('FAQ facts: wallet payments', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features: { walletPurchase: true } } });
  });
  test.afterAll(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: {} });
  });
  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: wallet payments return to the wallet, including priority before booking`, async ({
      page,
      baseURL,
    }) => {
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const copy = catalogs[locale].landing.faq.bb.q5;
      for (const id of ['faq-statuses', 'faq-change', 'faq-refunds']) {
        const q = await openQuestion(page, id);
        await expect(q.getByTestId('wallet-note')).toContainText(copy.wallet);
        if (id !== 'faq-change') await expect(q.getByTestId('wallet-note')).toContainText(copy.walletReturn);
      }
    });
  }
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
    await expect(q.getByText('Your data and backups are encrypted and stored in Singapore.')).toBeVisible();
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
    test(`${locale}: the FAQ link opens a policy with free cancellation in the queue, returns 2 hours before, fee only`, async ({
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
      // assert: the shared cancellation clause, free cancellation and the 2-hour cutoff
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

  test('en: the policy gives the free cancellation window and fee', async ({ page }) => {
    // arrange
    await page.goto('/policy');
    // act
    const article = page.locator('article');
    // assert
    await expect(article.getByText('only while your order is in the queue', { exact: false })).toBeVisible();
    await expect(
      article.getByText('Once the purchase starts, you can no longer cancel.', { exact: false }),
    ).toBeVisible();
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
      await expect(q.getByTestId('wallet-note')).toHaveCount(0);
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
