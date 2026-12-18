import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The landing FAQ's structure (docs/faq-structure.md): five groups by the moment the reader is in, each question
 * opens on a one-line answer, then at most one simple visual (numbered steps, a by-status list or a term list).
 * No tables, no card boxes, no second toggle inside an answer. Phone first (390 wide), then desktop.
 */
const faq = (page: Page) => page.locator('#faq');
const questions = (page: Page) => faq(page).locator('details.group');
const QUESTION_COUNT = 13; // q8 (success rate) is owner-gated off, see claims.ts

// question indexes (page order)
const Q = {
  how: 0,
  why: 1,
  preorders: 2,
  slots: 3,
  train: 4,
  status: 5,
  statuses: 6,
  words: 7,
  change: 8,
  ride: 9,
  gates: 10,
  refunds: 11,
  data: 12,
} as const;

const GROUPS = [
  { id: 'faq-before', name: 'Before you book', questions: 5 },
  { id: 'faq-waiting', name: 'While you wait', questions: 3 },
  { id: 'faq-after', name: 'After you book', questions: 3 },
  { id: 'faq-money', name: 'Money and refunds', questions: 1 },
  { id: 'faq-account', name: 'Account and privacy', questions: 1 },
] as const;

async function open(page: Page, n: number) {
  const q = questions(page).nth(n);
  await q.locator(':scope > summary').click();
  return q;
}

/** Open every question by clicking the summaries, like a person. */
async function openAll(page: Page) {
  const all = questions(page);
  for (let i = 0; i < (await all.count()); i++) {
    const q = all.nth(i);
    if ((await q.getAttribute('open')) === null) await q.locator(':scope > summary').click();
  }
}

async function setLocale(page: Page, baseURL: string | undefined, locale: 'en' | 'ms' | 'zh') {
  await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
}

const row = (q: ReturnType<Page['locator']>, statuses: string) =>
  q.locator(`[data-testid=status-row][data-statuses="${statuses}"]`);

test.describe('FAQ: groups by the moment', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('five labelled groups in order, each with its questions, and a jump row that reaches each one', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const nav = faq(page).getByRole('navigation', { name: 'Jump to a topic' });
    // act
    const headings = faq(page).getByRole('heading', { level: 3 });
    // assert
    await expect(headings).toHaveText(GROUPS.map(g => g.name));
    await expect(nav.getByRole('link')).toHaveText(GROUPS.map(g => g.name));
    for (const g of GROUPS) {
      const section = page.locator(`#${g.id}`);
      await expect(section).toHaveAccessibleName(g.name);
      await expect(section.locator('details.group')).toHaveCount(g.questions);
      await expect(nav.getByRole('link', { name: g.name })).toHaveAttribute('href', `#${g.id}`);
    }
    // every jump lands on its group heading, by mouse and by keyboard
    for (const g of GROUPS) {
      await nav.getByRole('link', { name: g.name }).click();
      await expect(page).toHaveURL(new RegExp(`#${g.id}$`));
      await expect(page.locator(`#${g.id}-title`)).toBeInViewport();
    }
    await nav.getByRole('link', { name: 'Before you book' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#faq-before$/);
    await expect(page.locator('#faq-before-title')).toBeInViewport();
  });

  test('one decorative seal for the whole FAQ, none in the group headings', async ({ page }) => {
    // arrange
    await page.goto('/');
    // act
    const seals = faq(page).locator('.mascot');
    // assert
    await expect(seals).toHaveCount(1);
    await expect(seals.first()).toHaveAttribute('data-mood', 'worried');
    await expect(seals.first()).toHaveAttribute('aria-hidden', 'true');
    await expect(faq(page).locator('h3 .mascot')).toHaveCount(0);
  });
});

test.describe('FAQ: no boxes inside the answers', () => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 1000 },
  ]) {
    test(`${viewport.width}px: no table, no nested toggle, no card panel anywhere in an open answer`, async ({
      page,
    }) => {
      // arrange
      await page.setViewportSize(viewport);
      await page.goto('/');
      // act
      await openAll(page);
      const report = await page.evaluate(() => {
        const answers = [...document.querySelectorAll('#faq details.group > div')];
        const boxed = answers.flatMap(a =>
          [...a.querySelectorAll('*')].filter(el => {
            if (el.closest('a, code, [data-status-chip], [data-testid=faq-steps] li > span')) return false;
            const cs = getComputedStyle(el);
            // a card: a full border on every side with a filled background, bigger than a chip or an icon tile
            const framed = ['Top', 'Right', 'Bottom', 'Left'].every(
              side => parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0,
            );
            const filled = cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
            const r = el.getBoundingClientRect();
            return framed && filled && r.width > 80 && r.height > 60;
          }),
        );
        return {
          tables: document.querySelectorAll('#faq table, #faq [role=table]').length,
          nested: document.querySelectorAll('#faq details details').length,
          boxed: boxed.map(el => `${el.tagName}.${el.className.toString().slice(0, 50)}`),
        };
      });
      // assert
      expect(report.tables).toBe(0);
      expect(report.nested).toBe(0);
      expect(report.boxed).toEqual([]);
    });
  }
});

test.describe('FAQ: one-line answers and simple visuals', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('every question opens on a one-line answer first', async ({ page }) => {
    // arrange
    await page.goto('/');
    await expect(questions(page)).toHaveCount(QUESTION_COUNT);
    // act + assert: per question, the first thing under the summary is the lead, and it is short
    for (let i = 0; i < QUESTION_COUNT; i++) {
      const q = await open(page, i);
      const lead = q.getByTestId('faq-lead');
      await expect(lead).toHaveCount(1);
      await expect(lead).toBeVisible();
      const text = (await lead.innerText()).trim();
      expect(text.length, `lead ${i + 1}: ${text}`).toBeGreaterThan(20);
      expect(text.length, `lead ${i + 1}: ${text}`).toBeLessThanOrEqual(90); // ADHD bar: one short line of plain words
      const firstChild = await q.locator(':scope > div > *').first().getAttribute('data-testid');
      expect(firstChild).toBe('faq-lead');
    }
  });

  test('how it works: four numbered steps and the no-stock line, nothing repeated', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.how);
    // act
    const steps = q.getByRole('list', { name: /four steps/i }).getByRole('listitem');
    // assert
    await expect(steps).toHaveCount(4);
    await expect(steps.nth(0)).toContainText('You order');
    await expect(steps.nth(1)).toContainText('AI predicts');
    await expect(steps.nth(1)).toContainText('refund or re-release tickets');
    await expect(steps.nth(2)).toContainText('made available on the KTMB site');
    await expect(steps.nth(3)).toContainText('We book the ticket on your behalf.');
    await expect(q.getByText('We keep no ticket stock. We only book for pending orders.')).toBeVisible();
    await expect(q.getByText('We book the ticket on your behalf.')).toHaveCount(1);
  });

  test('why buy: four reasons, the queue example is three steps with what customer 2 sees', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.why);
    // act
    const example = q.getByTestId('queue-example');
    const steps = example.getByRole('list', { name: 'Example: the queue for one timeslot' }).getByRole('listitem');
    // assert
    await expect(q.getByTestId('why-buy').locator(':scope > li')).toHaveCount(4);
    await expect(q.getByText('We check KTMB for you, all day.')).toBeVisible();
    await expect(q.getByText('We book a ticket the moment one is available.')).toBeVisible();
    await expect(q.getByText('Check your order status whenever you like.')).toBeVisible();
    for (const label of ['Pending', 'Buying', 'Completed'])
      await expect(q.getByText(label, { exact: true })).toBeVisible();
    await expect(example).toContainText('31/12/2023 · 8.30 AM · CIQ → JB Sentral');
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toContainText('Customer 1');
    await expect(steps.nth(0)).toContainText('Ordered for 3 people');
    await expect(steps.nth(1)).toContainText('Customer 2');
    await expect(steps.nth(1)).toContainText('Looking to order for 5 people');
    await expect(steps.nth(1)).toContainText('Sees: 3 pending tickets');
    await expect(steps.nth(2)).toContainText('Customer 2 can then pick the same timeslot or another.');
    // the PDPA lines keep the booking purpose and the consent condition, each on its own short line
    await expect(q.getByText('We follow PDPA.')).toBeVisible();
    await expect(
      q.getByText('We keep only what we need to run the service and fulfil your booking orders.'),
    ).toBeVisible();
    await expect(q.getByText('Marketing information: only with your consent.')).toBeVisible();
    await expect(q.getByText('For each timeslot of the day and direction you choose.')).toBeVisible();
  });

  test('order status: the link is a real 44px button and the chips are the app’s own', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.status);
    // act
    const link = q.getByRole('link', { name: 'Check my bookings' });
    const box = await link.boundingBox();
    // assert
    await expect(link).toHaveAttribute('href', '/bookings');
    expect(box!.height).toBeGreaterThanOrEqual(43.5);
    expect(box!.width).toBeGreaterThanOrEqual(43.5);
    for (const label of ['Pending', 'Buying', 'Completed'])
      await expect(q.getByText(label, { exact: true })).toBeVisible();
    await expect(q.getByText('Purchased')).toHaveCount(0);
  });

  test('statuses: the usual path is three numbered steps, then how a booking can end, then the rare checks', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.statuses);
    // act
    const usual = q.getByTestId('status-usual');
    const steps = usual.getByRole('listitem');
    // assert
    await expect(q.getByRole('heading', { level: 4 })).toHaveText([
      'The usual path',
      'How a booking can end',
      'Less common: a check is needed',
    ]);
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toContainText('Pending');
    await expect(steps.nth(0)).toContainText('Waiting in the queue for a KTMB seat.');
    await expect(steps.nth(1)).toContainText('Buying');
    await expect(steps.nth(2)).toContainText('Completed');
    await expect(q.getByTestId('status-ended').locator('dt')).toHaveText([
      'Cancelled',
      'Terminated',
      'Refunded',
      'Duplicate',
    ]);
    await expect(q.getByTestId('status-rare').locator('dt')).toHaveText(['Recovering', 'Requires Manual Intervention']);
  });

  test('change order: what you can do, by status, and the policy link', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.change);
    // act
    const rows = q.getByRole('list', { name: 'What you can do, by status' }).getByTestId('status-row');
    // assert: cancel while Pending, terminate once bought (the old "cancel any time" claim is gone)
    await expect(q.getByTestId('faq-lead')).toHaveText(
      'Cancel while Pending. Terminate up to 2 hours before departure.',
    );
    await expect(rows).toHaveCount(4);
    await expect(row(q, 'Pending')).toContainText('You can cancel. Nothing is charged.');
    await expect(row(q, 'Pending')).toContainText('Cancelling also drops your discounts and your place in the queue.');
    await expect(row(q, 'Pending')).toContainText('If you book again, you start at the back.');
    await expect(row(q, 'Completed')).toContainText('You can terminate until 2 hours before departure. A fee applies.');
    await expect(row(q, 'Buying Recovering RequireManualIntervention')).toContainText(
      'You cannot cancel or terminate. We are working on it.',
    );
    await expect(row(q, 'Cancelled Terminated Refunded Duplicate')).toContainText(
      'This booking has ended. You cannot cancel or terminate it.',
    );
    await expect(q.getByText('Secured tickets are not refunded')).toHaveCount(0);
    await expect(q.getByRole('link', { name: 'Delivery, cancellation and refund policy' })).toHaveAttribute(
      'href',
      '/policy',
    );
  });

  test('refunds: grouped by the moment, one row per outcome, then good to know', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.refunds);
    // act
    const headings = q.getByRole('heading', { level: 4 });
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText(
      'Not bought yet: nothing is charged. Terminated: refunded minus our fee.',
    );
    await expect(headings).toHaveText([
      'Before we buy your ticket',
      'After we buy your ticket',
      'Ended without a ticket',
      'While our team checks it',
      'Good to know',
    ]);
    await expect(q.getByTestId('money-before').getByTestId('status-row')).toHaveCount(2);
    await expect(row(q, 'Pending').getByTestId('status-outcome')).toHaveText('Not charged');
    await expect(row(q, 'Buying').getByTestId('status-outcome')).toHaveText('Charged when bought');
    await expect(row(q, 'Completed')).toContainText('Up to 2 hours before departure.');
    await expect(row(q, 'Terminated').getByTestId('status-outcome')).toHaveText('Part refund');
    await expect(row(q, 'Terminated')).toContainText(
      'Returned to the original card once KTMB confirms the cancellation',
    );
    await expect(row(q, 'Terminated')).toContainText('Minus our fee (currently 50% of the ticket, max SGD 5).');
    await expect(row(q, 'Cancelled Refunded Duplicate').getByTestId('status-outcome')).toHaveText('Not charged');
    await expect(row(q, 'RequireManualIntervention').getByTestId('status-outcome')).toHaveText('Money is safe');
    await expect(q.getByTestId('money-good').getByRole('listitem')).toHaveCount(6);
    await expect(q.getByRole('link', { name: 'Delivery, cancellation and refund policy' })).toHaveAttribute(
      'href',
      '/policy',
    );
    expect(await q.innerText()).not.toMatch(/cancellation charge/i);
  });

  test('words: one term, one line, priority wears its badge', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.words);
    // act
    const terms = q.locator('dt');
    // assert
    await expect(terms).toHaveText([
      /Priority queue\s*Priority/,
      'Standard queue',
      'Timeslot',
      'Pre-order',
      'KTMB release',
      'Secured',
      'Cancel',
      'Terminate',
    ]);
    await expect(q.getByTestId('term-row').filter({ hasText: 'Pre-order' })).toContainText('KTMB has not released yet');
    await expect(q.getByTestId('term-row').filter({ hasText: 'Terminate' })).toContainText('up to 2 hours');
  });

  test('timeslots: counts come from the data, one plain list per direction', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.slots);
    // act
    const sg = q.getByTestId('times-sgToJb').getByRole('listitem');
    const jb = q.getByTestId('times-jbToSg').getByRole('listitem');
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText('13 timeslots from SG to JB, 18 from JB to SG.');
    await expect(q.getByRole('heading', { level: 4 })).toHaveText([
      'SG -> JB · 13 timeslots',
      'JB -> SG · 18 timeslots',
    ]);
    await expect(sg).toHaveCount(13);
    await expect(jb).toHaveCount(18);
    await expect(sg.nth(3)).toHaveText('12:30 PM');
    await expect(jb.first()).toHaveText('5:00 AM');
    await expect(jb.last()).toHaveText('10:45 PM');
  });

  test('the KTMB ride: both direction cutoffs in the lead, the 30-minute tip is advice in the timeline', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.ride);
    // act
    const stops = q.locator('figure ol > li');
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText('Gates close 20 min before departure in SG, 10 min in JB.');
    await expect(q.locator('figure figcaption')).toHaveText('Example: the 9.45am train from SG to JB');
    await expect(stops).toHaveCount(5);
    await expect(stops.nth(0)).toContainText('9:15');
    await expect(stops.nth(0)).toContainText('recommended');
    await expect(stops.nth(0)).toContainText('Best to be in the queue at least 30 minutes');
    await expect(stops.nth(1)).toContainText('9:25');
    await expect(stops.nth(1)).toContainText('Strictly 20 minutes before departure');
    await expect(stops.nth(2)).toContainText('9:25');
    await expect(stops.nth(2)).toContainText('9:45');
    await expect(stops.nth(2)).toContainText('Singapore and Malaysia');
    await expect(stops.nth(3)).toContainText('9:45');
    await expect(stops.nth(4)).toContainText('9:50');
    await expect(stops.nth(4)).toContainText('You are free to roam.');
  });

  test('gates: the answer is the one line, both closing times, nothing to decode', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.gates);
    // act
    const body = q.locator(':scope > div > *');
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText(
      'Singapore: gates close 20 minutes before departure. Johor: 10 minutes.',
    );
    await expect(body).toHaveCount(1);
  });

  test('data handling: five promises, who gets what (name, what, why), both privacy links one tap away', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.data);
    // act
    const promises = q.getByRole('list', { name: 'How we keep it safe' }).getByRole('listitem');
    const who = q.getByTestId('data-who');
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText('We never sell your data. See who gets it below.');
    await expect(promises).toHaveCount(5);
    await expect(promises.nth(0)).toContainText(
      'Encrypted at rest: the database and its backups (AWS encrypted volumes and S3, Singapore region).',
    );
    await expect(promises.nth(1)).toContainText('Never sold');
    await expect(promises.nth(2)).toContainText('Staff see masked details by default. Every access is logged.');
    await expect(promises.nth(2).getByTestId('masked-samples')).toContainText('LIM M** L***');
    await expect(promises.nth(2).getByTestId('masked-samples')).toContainText('E76****1B');
    await expect(promises.nth(2)).toContainText(
      'Full details open only when you ask us for help. We check your username.',
    );
    await expect(promises.nth(2)).toContainText('Staff can also open them to complete your booking or a payout.');
    await expect(promises.nth(3)).toContainText('nothing extra is collected for it, only what the service needs');
    await expect(promises.nth(4)).toContainText('we delete your personal details, including your sign-in account');
    await expect(who.getByRole('heading', { level: 4 })).toHaveText('Who gets your data, what and why');
    await expect(who.locator('dt')).toHaveText([
      'KTMB',
      'Airwallex',
      'AWS',
      'Google Fonts',
      'Google',
      'Cloudflare',
      'Lark',
      'Partners',
    ]);
    await expect(who.getByTestId('term-row').filter({ hasText: 'KTMB' })).toContainText(
      "Each passenger's full name, gender, passport number and expiry",
    );
    await expect(who.getByTestId('term-row').filter({ hasText: 'Airwallex' })).toContainText(
      'Card details (typed on their page); PayNow mobile for payouts',
    );
    await expect(who.getByTestId('term-row').filter({ hasText: 'Google Fonts' })).toContainText(
      'IP address and browser type',
    );
    await expect(who.getByTestId('term-row').filter({ hasText: 'Lark' })).toContainText('Emails you send us');
    await expect(who.getByTestId('term-row').filter({ hasText: 'Partners' })).toContainText('Cleon');
    await expect(who.getByTestId('term-row').filter({ hasText: 'Cloudflare' })).toContainText('DNS only');
    await expect(q.getByText('No data is shared with external parties')).toHaveCount(0);
    await expect(q.getByRole('link', { name: 'Read our privacy policy' })).toHaveAttribute('href', '/privacy');
    await expect(q.getByRole('link', { name: /KTMB's privacy policy/ })).toHaveAttribute('target', '_blank');
  });

  test('why the train: unpredictable traffic stays a qualifier, the 4-hour delay is tied to other modes', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.train);
    // act
    const rows = q.getByTestId('term-row');
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText('The train skips road traffic and has its own customs check.');
    await expect(q.locator('dt')).toHaveText(['Unpredictable road traffic', 'Customs']);
    await expect(rows.nth(0).locator('dd').nth(0)).toHaveText('Train: Avoided');
    await expect(rows.nth(0).locator('dd').nth(1)).toHaveText('Other modes: Possible');
    await expect(rows.nth(1).locator('dd').nth(0)).toHaveText('Train: Dedicated check, train passengers only');
    await expect(rows.nth(1).locator('dd').nth(1)).toHaveText('Other modes: Potential 4-hour delays');
    await expect(q.getByText('30 min journey', { exact: true })).toBeVisible();
    await expect(q.getByText('Limited seats and a dedicated customs check keep it quick.')).toBeVisible();
  });
});

test.describe('FAQ: phone ergonomics', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('no sideways scroll with everything open, at 390 and 360 wide', async ({ page }) => {
    // arrange
    await page.goto('/');
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      // act
      await openAll(page);
      // assert
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, `${width}px`).toBeLessThanOrEqual(0);
      const wide = await page.evaluate(() => {
        const limit = window.innerWidth;
        return [...document.querySelectorAll('#faq > .mx-auto *')]
          .filter(el => el.getBoundingClientRect().right > limit + 1 && getComputedStyle(el).position !== 'absolute')
          .map(el => `${el.tagName}.${(el as HTMLElement).className.toString().slice(0, 40)}`);
      });
      expect(wide, `${width}px`).toEqual([]);
    }
  });

  test('every FAQ link, button and summary is at least 44px in both directions, and no text is below 14px', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    await openAll(page);
    // act
    const report = await page.evaluate(() => {
      const small: string[] = [];
      const tiny: string[] = [];
      document.querySelectorAll('#faq summary, #faq button, #faq a').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.height < 43.5 || r.width < 43.5)
          small.push(
            `${el.tagName} ${r.width.toFixed(1)}x${r.height.toFixed(1)} ${(el.textContent ?? '').trim().slice(0, 30)}`,
          );
      });
      const walker = document.createTreeWalker(document.querySelector('#faq')!, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent?.trim()) continue;
        const el = n.parentElement!;
        if (el.closest('[aria-hidden=true] svg')) continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size < 14) tiny.push(`${size}px ${n.textContent.trim().slice(0, 30)}`);
      }
      return { small, tiny };
    });
    // assert
    expect(report.small).toEqual([]);
    expect(report.tiny).toEqual([]);
  });
});

test.describe('FAQ: easy to read (ADHD / dyslexia bar)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('everything is closed until asked', async ({ page }) => {
    // arrange
    await page.goto('/');
    // act
    const opened = await page.locator('#faq details[open]').count();
    // assert
    expect(opened).toBe(0);
  });

  test('no wall of text: every visible line block is short, body text is 16px+, text is left-aligned', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    await openAll(page);
    // act
    const report = await page.evaluate(() => {
      const long: string[] = [];
      const small: string[] = [];
      const aligned: string[] = [];
      document
        .querySelectorAll(
          '#faq details.group p, #faq details.group li, #faq details.group dd, #faq details.group figcaption',
        )
        .forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (el.closest('[aria-hidden=true]')) return;
          const own = [...el.childNodes]
            .filter(n => n.nodeType === 3)
            .map(n => n.textContent)
            .join('')
            .trim();
          const text = (el.textContent ?? '').trim();
          const cs = getComputedStyle(el);
          // one idea per line: the longest line of copy (the PayNow refund rule) is ~115 characters, 3 lines at 390
          if (own.length > 120) long.push(text.slice(0, 40) + ' ' + own.length);
          if (own.length > 40 && parseFloat(cs.fontSize) < 16) small.push(text.slice(0, 40) + ' ' + cs.fontSize);
          if (['justify', 'center'].includes(cs.textAlign) && own.length > 40)
            aligned.push(text.slice(0, 40) + ' ' + cs.textAlign);
        });
      return { long, small, aligned };
    });
    // assert
    expect(report.long).toEqual([]);
    expect(report.small).toEqual([]);
    expect(report.aligned).toEqual([]);
  });
});

test.describe('FAQ: motion', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('with reduced motion nothing in the FAQ animates', async ({ page }) => {
    // arrange (the Playwright config runs with reduced motion on)
    await page.goto('/');
    await open(page, Q.change);
    // act
    await page.waitForTimeout(100);
    // assert
    const running = await page.evaluate(
      () => document.getAnimations().filter(a => (a.effect as KeyframeEffect | null)?.target?.closest('#faq')).length,
    );
    expect(running).toBe(0);
  });
});

test.describe('FAQ: languages', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const cases = [
    {
      locale: 'ms' as const,
      cancelLead: 'Batal jika Belum Selesai.',
      byStatus: 'Apa yang boleh anda buat, mengikut status',
      groups: ['Sebelum menempah', 'Semasa menunggu', 'Selepas menempah', 'Wang dan pemulangan', 'Akaun dan privasi'],
      clock: /PG|PTG/,
      scope: 'Dikongsi hanya dengan pihak di sini',
    },
    {
      locale: 'zh' as const,
      cancelLead: '待处理时可取消。',
      byStatus: '各状态下您可以做什么',
      groups: ['预订之前', '等待期间', '预订之后', '费用与退款', '账户与隐私'],
      clock: /上午|下午/,
      scope: '只分享给这里列出的各方',
    },
  ];

  for (const c of cases) {
    test(`${c.locale}: groups, leads and lists translate, nothing overflows`, async ({ page, baseURL }) => {
      // arrange
      await setLocale(page, baseURL, c.locale);
      await page.goto('/');
      // act
      await openAll(page);
      // assert
      await expect(faq(page).getByRole('heading', { level: 3 })).toHaveText(c.groups);
      await expect(questions(page)).toHaveCount(QUESTION_COUNT);
      await expect(faq(page).getByTestId('faq-lead')).toHaveCount(QUESTION_COUNT);
      await expect(faq(page).getByText(c.cancelLead).first()).toBeVisible();
      await expect(faq(page).getByRole('list', { name: c.byStatus })).toBeVisible();
      await expect(faq(page).getByText(c.scope).first()).toBeVisible();
      // no English left in the copy
      const text = await faq(page).innerText();
      for (const english of [
        'More detail',
        'Not secured yet',
        'AI predicts',
        'Unpredictable',
        'Check my bookings',
        'Delivery, cancellation',
        'Before you book',
        'Good to know',
        'The usual path',
      ]) {
        expect(text, english).not.toContain(english);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(
        0,
      );
    });

    test(`${c.locale}: the ride lead has both cutoffs, the timeline and the timeslots use one clock`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, c.locale);
      await page.goto('/');
      // act
      const ride = await open(page, Q.ride);
      // assert: 20 and 10 in the lead, 30 only in the timeline tip
      const lead = await ride.getByTestId('faq-lead').innerText();
      expect(lead).toContain('20');
      expect(lead).toContain('10');
      expect(lead).not.toContain('30');
      await expect(ride.locator('figure ol > li').first()).toContainText('30');
      await expect(ride.locator('figure ol > li').first()).toContainText(/9:15/);
      await expect(ride.locator('figure ol > li').first()).toContainText(c.clock);
      await ride.locator(':scope > summary').click();
      const slots = await open(page, Q.slots);
      await expect(slots.getByTestId('times-sgToJb').getByRole('listitem').first()).toHaveText(c.clock);
      await expect(slots.getByTestId('times-jbToSg').getByRole('listitem')).toHaveCount(18);
      await expect(slots.getByTestId('times-sgToJb').getByRole('listitem')).toHaveCount(13);
    });
  }
});

test.describe('FAQ: desktop layout', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('one centred column, the same single-column answers as the phone, nothing overflows', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.how);
    // act
    const items = q.getByRole('list', { name: /four steps/i }).getByRole('listitem');
    const boxes = await Promise.all([0, 1, 2, 3].map(i => items.nth(i).boundingBox()));
    const column = await faq(page).locator(':scope > .mx-auto').boundingBox();
    // assert: the steps read top to bottom, and the column stays a readable width
    for (let i = 1; i < 4; i++) expect(boxes[i]!.y).toBeGreaterThan(boxes[i - 1]!.y);
    expect(column!.width).toBeLessThanOrEqual(672);
    await openAll(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
