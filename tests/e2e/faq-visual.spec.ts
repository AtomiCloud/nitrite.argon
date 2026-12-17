import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The landing FAQ is visual: a one-line answer first, then a diagram, a table or a toggle, and the long
 * wording behind "More detail". Phone first (390 wide), then desktop. Runs on both Playwright projects.
 */
const faq = (page: Page) => page.locator('#faq');
const questions = (page: Page) => faq(page).locator('details.group');
const QUESTION_COUNT = 11; // q8 (success rate) is owner-gated off, see claims.ts

// question indexes (page order)
const Q = {
  how: 0,
  why: 1,
  status: 2,
  change: 3,
  refunds: 4,
  preorders: 5,
  data: 6,
  ride: 7,
  slots: 8,
  gates: 9,
  train: 10,
} as const;

async function open(page: Page, n: number) {
  const q = questions(page).nth(n);
  await q.locator(':scope > summary').click();
  return q;
}

async function openAll(page: Page, withDetail = true) {
  await page.evaluate(detail => {
    document
      .querySelectorAll('#faq details')
      .forEach(d => ((d as HTMLDetailsElement).open = detail || d.classList.contains('group')));
  }, withDetail);
}

async function setLocale(page: Page, baseURL: string | undefined, locale: 'en' | 'ms' | 'zh') {
  await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
}

test.describe('FAQ: one-line answers and visuals', () => {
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
      // the lead comes before any visual
      const firstChild = await q.locator(':scope > div > *').first().getAttribute('data-testid');
      expect(firstChild).toBe('faq-lead');
    }
  });

  test('how it works is a four-step flow, with the long wording behind More detail', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.how);
    // act
    const steps = q.getByRole('list', { name: /four steps/i }).getByRole('listitem');
    const more = q.locator('details').filter({ hasText: 'More detail' });
    // assert
    await expect(steps).toHaveCount(4);
    await expect(steps.nth(1)).toContainText('AI predicts');
    await expect(steps.nth(2)).toContainText('made available on the KTMB site');
    await expect(more).not.toHaveAttribute('open', '');
    await expect(q.getByText('We do not keep stock of any train tickets')).toBeHidden();
    await more.locator('summary').click();
    await expect(q.getByText('We do not keep stock of any train tickets')).toBeVisible();
    await expect(q.getByText('use our AI systems to predict')).toBeVisible();
  });

  test('why buy: the queue example is full card width and the 3 pending tickets sit with customer 2', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.why);
    // act
    const example = q.getByRole('img', { name: /customer 1 has ordered for 3 people/ });
    const row = example.locator(':scope > div').nth(1);
    const [exampleBox, cardBox] = await Promise.all([example.boundingBox(), q.locator('ul').first().boundingBox()]);
    // assert
    await expect(example).toBeVisible();
    await expect(row).toContainText('Customer 2');
    await expect(row).toContainText('Sees: 3 pending tickets');
    expect(exampleBox!.width).toBeGreaterThan(cardBox!.width - 40);
    // the PDPA lines keep the booking purpose and the consent condition, each on its own short line
    await expect(q.getByText('We follow PDPA.')).toBeVisible();
    await expect(
      q.getByText('We keep only what you consensually give us to fulfil your booking orders.'),
    ).toBeVisible();
    await expect(q.getByText('Marketing information: only with your consent.')).toBeVisible();
    await expect(q.getByText('For each timeslot of the day and direction you choose.')).toBeVisible();
  });

  test('order status: the link is a real 44px button', async ({ page }) => {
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
    await expect(q.getByText('Purchased')).toBeVisible();
  });

  test('refund wording survives: the original cancel sentence is in More detail, the policy link stays', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const change = await open(page, Q.change);
    // act
    await change.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    // assert: Q4 keeps the original sentence word for word
    await expect(
      change.getByText(
        'You can cancel tickets at any time. However, if the tickets have been secured by our system, you will not be refunded for the cancelled ticket.',
      ),
    ).toBeVisible();
    // Q5 has no nested detail repeating the lead and the table, only the direct policy link
    await change.locator(':scope > summary').click();
    const refunds = await open(page, Q.refunds);
    await expect(refunds.locator('details')).toHaveCount(0);
    await expect(refunds.getByRole('link', { name: 'Delivery, cancellation and refund policy' })).toHaveAttribute(
      'href',
      '/policy',
    );
    await expect(refunds.getByTestId('faq-lead')).toHaveText('Full refund if not secured yet. No refund once secured.');
  });

  test('the refund comparison is a real table, focused on eligibility', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.refunds);
    // act
    const table = q.getByRole('table', { name: 'Cancelling is always allowed. Refund by ticket status:' });
    // assert
    await expect(table).toBeVisible();
    await expect(table.getByRole('columnheader')).toHaveText(['Ticket status', 'Refund']);
    await expect(table.getByRole('rowheader')).toHaveText(['Not secured yet', 'Secured']);
    // on a phone each cell also carries its (aria-hidden) column label
    await expect(table.getByRole('cell')).toContainText(['Full refund', 'Not eligible']);
    await expect(table.locator('caption')).toBeVisible();
    await expect(table.locator('th[scope=col]')).toHaveCount(2);
    await expect(table.locator('th[scope=row]')).toHaveCount(2);
  });

  test('on a phone the tables stack into small cards, and the column label is read once', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.train);
    const table = q.getByRole('table');
    // act
    const rows = table.getByRole('row');
    const box = await table.boundingBox();
    const tree = await table.ariaSnapshot();
    // assert: the column headings are replaced by a label on each cell, and the table fits the screen
    await expect(table.locator('thead')).toHaveCSS('position', 'absolute'); // sr-only
    await expect(table.getByTestId('cell-label').first()).toHaveText('Train');
    await expect(table.getByTestId('cell-label').first()).toHaveAttribute('aria-hidden', 'true');
    await expect(table.getByTestId('cell-label').nth(1)).toHaveText('Other modes');
    expect(await rows.count()).toBe(3); // header + traffic + customs
    expect(box!.width).toBeLessThanOrEqual(390);
    // the accessibility tree has the column headers, and the cells do not repeat them
    expect(tree).toContain('columnheader "Train"');
    expect(tree).not.toMatch(/cell "(Train|Other modes) /);
  });

  test('timeslots: counts come from the data, one row per direction, all departures exposed', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.slots);
    // act
    const rail = q.getByRole('img', { name: /SG -> JB: 13 timeslots/ });
    const table = q.getByRole('table');
    const sg = table.getByTestId('times-sgToJb').getByRole('listitem');
    const jb = table.getByTestId('times-jbToSg').getByRole('listitem');
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText('13 timeslots from SG to JB, 18 from JB to SG.');
    await expect(rail).toHaveAccessibleName(/JB -> SG: 18 timeslots, from 5:00 AM to 10:45 PM/);
    await expect(table.getByRole('rowheader')).toHaveCount(2);
    await expect(table.getByRole('row')).toHaveCount(3); // header + one row per direction
    await expect(sg).toHaveCount(13);
    await expect(jb).toHaveCount(18);
    await expect(sg.nth(3)).toHaveText('12:30 PM');
    await expect(jb.last()).toHaveText('10:45 PM');
  });

  test('timeslots on a phone: the two direction rows stack', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.slots);
    const table = q.getByRole('table');
    // act
    const [a, b] = await Promise.all([
      table.getByRole('row').nth(1).boundingBox(),
      table.getByRole('row').nth(2).boundingBox(),
    ]);
    const head = await table.getByRole('rowheader').first().boundingBox();
    const cell = await table.getByRole('cell').first().boundingBox();
    // assert: rows are on top of each other, and within a row the heading sits above its times
    expect(b!.y).toBeGreaterThan(a!.y + a!.height - 2);
    expect(cell!.y).toBeGreaterThan(head!.y + head!.height - 2);
    expect(Math.abs(cell!.x - head!.x)).toBeLessThan(2);
  });

  test('the KTMB ride: both direction cutoffs in the lead, the 30-minute tip is advice in the timeline', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.ride);
    // act
    const stops = q.locator('figure ol > li');
    const more = q.locator('details').filter({ hasText: 'More detail' });
    // assert: with More detail still shut, both cutoffs are in the lead
    await expect(more).not.toHaveAttribute('open', '');
    await expect(q.getByTestId('faq-lead')).toContainText('20 minutes before departure from Singapore');
    await expect(q.getByTestId('faq-lead')).toContainText('10 from Johor');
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
    // the original note about the other direction is still in More detail
    await more.locator('summary').click();
    await expect(q.getByText('NOTE: Train from JB-> SG closes')).toBeVisible();
  });

  test('gates: both closing times are on screen and drawn to scale', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.gates);
    // act
    const rows = q.locator('ul > li');
    // assert
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Singapore to Johor: 20 minutes before departure');
    await expect(rows.nth(1)).toContainText('Johor to Singapore: 10 minutes before departure');
    const [a, b] = await Promise.all(
      [0, 1].map(async i => {
        const track = rows.nth(i).getByTestId('gate-track');
        const marker = track.locator('span.bg-catch');
        const t = await track.boundingBox();
        const m = await marker.boundingBox();
        return (m!.x + m!.width / 2 - t!.x) / t!.width;
      }),
    );
    expect(a).toBeLessThan(0.03); // 20 minutes: the far end
    expect(b).toBeGreaterThan(0.45); // 10 minutes: half way
    expect(b).toBeLessThan(0.55);
  });

  test('data handling: five scoped promises in the original words, both privacy links one tap away', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.data);
    // act
    const tiles = q.getByRole('list', { name: 'How we handle your data' }).getByRole('listitem');
    // assert: the scope is visible and the qualifiers are intact
    await expect(q.getByTestId('faq-lead')).toContainText('These rules cover SnatcherSeal only');
    expect((await q.getByTestId('faq-lead').innerText()).startsWith('These rules cover')).toBe(true);
    await expect(q.getByTestId('faq-lead')).toContainText('KTMB has its own policy');
    await expect(tiles).toHaveCount(5);
    await expect(tiles.nth(0)).toHaveText('Personal data is encrypted at rest in the database.');
    await expect(tiles.nth(1)).toHaveText('No data is shared with external parties.');
    await expect(tiles.nth(2)).toHaveText('Internal staff cannot access personally identifiable information.');
    await expect(tiles.nth(3)).toContainText('nothing is collected for it, only what booking needs');
    await expect(tiles.nth(4)).toContainText('deleted instantly from our database');
    // the original wording is one tap away
    await q.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    await expect(
      q.getByText('No personal identifiable information is allowed to be accessed by internal staff'),
    ).toBeVisible();
    await expect(
      q.getByText('Upon rejection of marketing permissions, no personal data will be collected for marketing purposes'),
    ).toBeVisible();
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
    const table = q.getByRole('table');
    // assert
    await expect(q.getByTestId('faq-lead')).toContainText('Other modes risk potential 4-hour customs delays');
    await expect(table.getByRole('rowheader').first()).toHaveText('Unpredictable road traffic');
    await expect(table.getByRole('cell').nth(1)).toContainText('Possible');
    await expect(table.getByText('Dedicated check, train passengers only')).toBeVisible();
    await expect(q.getByText(/kept quick by limited seats and a dedicated customs check/)).toBeVisible();
    await expect(q.getByText('30 min', { exact: true })).toBeVisible();
  });
});

test.describe('FAQ: charged-vs-refunded toggle', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('flips the result both ways, with buttons that report their state', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.change);
    const unsecured = q.getByRole('button', { name: 'Not secured yet', exact: true });
    const secured = q.getByRole('button', { name: 'Secured', exact: true });
    const result = q.getByTestId('refund-diagram');
    // assert: starts on "not secured yet", with exactly ONE refund result on screen
    await expect(unsecured).toHaveAttribute('aria-pressed', 'true');
    await expect(secured).toHaveAttribute('aria-pressed', 'false');
    await expect(result).toHaveCount(1);
    await expect(result).toContainText('Full refund');
    await expect(q.getByRole('status')).toContainText('Cancel now and you get a full refund.');
    // act: secured
    await secured.click();
    // assert
    await expect(secured).toHaveAttribute('aria-pressed', 'true');
    await expect(unsecured).toHaveAttribute('aria-pressed', 'false');
    await expect(result).toHaveCount(1);
    await expect(result).toContainText('Not eligible');
    await expect(result).not.toContainText('Full refund');
    await expect(q.getByRole('status')).toContainText('Cancel now and the ticket is cancelled, but not refunded.');
    // act: and back
    await unsecured.click();
    await expect(result).toContainText('Full refund');
    await expect(result).not.toContainText('Not eligible');
  });

  test('the pressed button has a shape cue (a check mark), not only a colour', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.change);
    const unsecured = q.getByRole('button', { name: 'Not secured yet', exact: true });
    const secured = q.getByRole('button', { name: 'Secured', exact: true });
    // act + assert
    await expect(unsecured.locator('svg')).toHaveCount(1);
    await expect(secured.locator('svg')).toHaveCount(0);
    await secured.click();
    await expect(secured.locator('svg')).toHaveCount(1);
    await expect(unsecured.locator('svg')).toHaveCount(0);
  });

  test('works from the keyboard', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.change);
    const secured = q.getByRole('button', { name: 'Secured', exact: true });
    // act
    await secured.focus();
    await page.keyboard.press('Enter');
    // assert
    await expect(secured).toHaveAttribute('aria-pressed', 'true');
    await expect(secured).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Space');
    await expect(q.getByRole('button', { name: 'Not secured yet', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('buttons show a visible focus ring', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.change);
    const unsecured = q.getByRole('button', { name: 'Not secured yet', exact: true });
    // act
    await page.keyboard.press('Tab'); // make the page keyboard-modal
    await unsecured.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    // assert
    await expect(unsecured).toBeFocused();
    const outline = await unsecured.evaluate(el => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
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

  test('the gate legend and the 20/10-minute markers stay inside the card in every language', async ({
    page,
    baseURL,
  }) => {
    // arrange
    for (const locale of ['en', 'ms', 'zh'] as const) {
      await page.context().clearCookies();
      await setLocale(page, baseURL, locale);
      await page.goto('/');
      const q = await open(page, Q.gates);
      // act
      const card = await q.locator('ul').first().boundingBox();
      const parts = await q.locator('[data-testid=gate-legend] > span, [data-testid=gate-track] > span').all();
      // assert: every label and marker keeps at least 8px from the card's border
      for (const part of parts) {
        const b = (await part.boundingBox())!;
        expect(b.x, `${locale} left`).toBeGreaterThanOrEqual(card!.x + 8);
        expect(b.x + b.width, `${locale} right`).toBeLessThanOrEqual(card!.x + card!.width - 8);
      }
    }
  });
});

test.describe('FAQ: easy to read (ADHD / dyslexia bar)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('everything is closed until asked, and "More detail" folds are shut', async ({ page }) => {
    // arrange
    await page.goto('/');
    // act
    const open = await page.locator('#faq details[open]').count();
    // assert
    expect(open).toBe(0);
  });

  test('no wall of text: every visible line block is short, body text is 16px+, text is left-aligned', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    await openAll(page, false); // questions open, More detail folds shut
    // act
    const report = await page.evaluate(() => {
      const long: string[] = [];
      const small: string[] = [];
      const aligned: string[] = [];
      document
        .querySelectorAll('#faq details.group p, #faq details.group li, #faq details.group figcaption')
        .forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (el.closest('[aria-hidden=true]') || el.closest('details:not([open])')) return; // folded away
          const own = [...el.childNodes]
            .filter(n => n.nodeType === 3)
            .map(n => n.textContent)
            .join('')
            .trim();
          const text = (el.textContent ?? '').trim();
          const cs = getComputedStyle(el);
          if (own.length > 90) long.push(text.slice(0, 40) + ' ' + own.length);
          if (own.length > 40 && parseFloat(cs.fontSize) < 16 && !el.matches('figcaption'))
            small.push(text.slice(0, 40) + ' ' + cs.fontSize);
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
    const q = await open(page, Q.change);
    // act
    await q.getByRole('button', { name: 'Secured', exact: true }).click();
    await page.waitForTimeout(100);
    // assert
    const running = await page.evaluate(
      () => document.getAnimations().filter(a => (a.effect as KeyframeEffect | null)?.target?.closest('#faq')).length,
    );
    expect(running).toBe(0);
  });

  test.describe('when motion is allowed', () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });

    test('the refund result animates with transform and opacity only', async ({ page }) => {
      // arrange
      await page.goto('/');
      const q = await open(page, Q.change);
      // act
      await q.getByRole('button', { name: 'Secured', exact: true }).click();
      const props = await page.evaluate(() => {
        const out = new Set<string>();
        document
          .getAnimations()
          .filter(a => (a.effect as KeyframeEffect | null)?.target?.closest('[data-testid=refund-diagram]'))
          .forEach(a =>
            (a.effect as KeyframeEffect).getKeyframes().forEach(k =>
              Object.keys(k).forEach(p => {
                if (!['offset', 'easing', 'composite', 'computedOffset'].includes(p)) out.add(p);
              }),
            ),
          );
        return [...out];
      });
      // assert
      expect(props.length).toBeGreaterThan(0);
      for (const p of props) expect(['opacity', 'transform', 'scale', 'translate', 'rotate']).toContain(p);
    });
  });
});

test.describe('FAQ: languages', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const cases = [
    {
      locale: 'ms' as const,
      cancelLead: 'Batal bila-bila masa.',
      toggle: 'Belum diamankan',
      more: 'Butiran lanjut',
      clock: /PG|PTG/,
      scope: 'Peraturan ini hanya untuk SnatcherSeal',
    },
    {
      locale: 'zh' as const,
      cancelLead: '可随时取消。',
      toggle: '尚未锁定',
      more: '更多详情',
      clock: /上午|下午/,
      scope: '这些规则仅适用于 SnatcherSeal',
    },
  ];

  for (const c of cases) {
    test(`${c.locale}: every question has its lead, visuals translate, nothing overflows`, async ({
      page,
      baseURL,
    }) => {
      // arrange
      await setLocale(page, baseURL, c.locale);
      await page.goto('/');
      // act
      await openAll(page);
      // assert
      await expect(questions(page)).toHaveCount(QUESTION_COUNT);
      await expect(faq(page).getByTestId('faq-lead')).toHaveCount(QUESTION_COUNT);
      await expect(faq(page).getByText(c.cancelLead).first()).toBeVisible();
      await expect(faq(page).getByRole('button', { name: c.toggle, exact: true })).toBeVisible();
      await expect(faq(page).getByText(c.more).first()).toBeVisible();
      await expect(faq(page).getByText(c.scope).first()).toBeVisible();
      // no English left in the new copy
      const text = await faq(page).innerText();
      for (const english of [
        'More detail',
        'Not secured yet',
        'AI predicts',
        'Unpredictable',
        'Check my bookings',
        'Delivery, cancellation',
        'Direction',
      ]) {
        expect(text, english).not.toContain(english);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(
        0,
      );
    });

    test(`${c.locale}: the ride lead has both cutoffs with details shut, the chart and the table use one clock`, async ({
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
      await ride.locator(':scope > summary').click();
      const slots = await open(page, Q.slots);
      await expect(slots.getByRole('img').first()).toHaveAccessibleName(c.clock);
      await expect(slots.getByTestId('times-sgToJb').getByRole('listitem').first()).toHaveText(c.clock);
      await expect(slots.getByTestId('times-jbToSg').getByRole('listitem')).toHaveCount(18);
      await expect(slots.getByTestId('times-sgToJb').getByRole('listitem')).toHaveCount(13);
    });
  }

  test('zh: refund toggle works and speaks Chinese', async ({ page, baseURL }) => {
    // arrange
    await setLocale(page, baseURL, 'zh');
    await page.goto('/');
    const q = await open(page, Q.change);
    // act
    await q.getByRole('button', { name: '已锁定', exact: true }).click();
    // assert
    await expect(q.getByRole('status')).toContainText('现在取消，车票会被取消，但不予退款。');
    await expect(q.getByTestId('refund-diagram')).toContainText('不予退款');
  });
});

test.describe('FAQ: desktop layout', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('the flow is a row of four, the tables are plain tables, nothing overflows', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, Q.how);
    // act
    const items = q.getByRole('list', { name: /four steps/i }).getByRole('listitem');
    const boxes = await Promise.all([0, 1, 2, 3].map(i => items.nth(i).boundingBox()));
    // assert: same row, left to right
    for (let i = 1; i < 4; i++) {
      expect(Math.abs(boxes[i]!.y - boxes[0]!.y)).toBeLessThan(2);
      expect(boxes[i]!.x).toBeGreaterThan(boxes[i - 1]!.x);
    }
    await openAll(page);
    const table = questions(page).nth(Q.refunds).getByRole('table');
    await expect(table.locator('thead')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
