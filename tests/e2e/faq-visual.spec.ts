import { expect, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The landing FAQ is visual: a one-line answer first, then a diagram, a table or a toggle, and the long
 * wording behind "More detail". Phone first (390 wide), then desktop. Runs on both Playwright projects.
 */
const faq = (page: Page) => page.locator('#faq');
const questions = (page: Page) => faq(page).locator('details.group');
const QUESTION_COUNT = 11; // q8 (success rate) is owner-gated off, see claims.ts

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
      expect(text.length, `lead ${i + 1}: ${text}`).toBeLessThanOrEqual(140);
      // the lead comes before any visual
      const firstChild = await q.locator(':scope > div > *').first().getAttribute('data-testid');
      expect(firstChild).toBe('faq-lead');
    }
  });

  test('how it works is a four-step flow, with the long wording behind More detail', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 0);
    // act
    const steps = q.getByRole('list', { name: /four steps/i }).getByRole('listitem');
    const more = q.locator('details').filter({ hasText: 'More detail' });
    // assert
    await expect(steps).toHaveCount(4);
    await expect(steps.nth(1)).toContainText('AI predicts');
    await expect(more).not.toHaveAttribute('open', '');
    await expect(q.getByText('We do not keep stock of any train tickets')).toBeHidden();
    await more.locator('summary').click();
    await expect(q.getByText('We do not keep stock of any train tickets')).toBeVisible();
    await expect(q.getByText('use our AI systems to predict')).toBeVisible();
  });

  test('refund wording survives: full refund when not secured, none once secured, nothing dropped', async ({
    page,
  }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 4);
    // act
    await q.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    // assert: the original sentence is still there, word for word
    await expect(
      q.getByText('Full refunds are provided for tickets that have not been secured by our system.'),
    ).toBeVisible();
    await expect(
      q.getByText('tickets secured by our system can be cancelled, but will not be eligible for refunds.'),
    ).toBeVisible();
    await expect(q.getByRole('link', { name: 'here' })).toHaveAttribute('href', '/policy');
  });

  test('the cancel/refund comparison is a real table with caption and headers', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 4);
    // act
    const table = q.getByRole('table', { name: 'What happens when you cancel a ticket' });
    // assert
    await expect(table).toBeVisible();
    await expect(table.getByRole('columnheader')).toHaveText(['Ticket status', 'Not secured yet', 'Secured']);
    await expect(table.getByRole('rowheader')).toHaveText(['Cancel', 'Refund']);
    await expect(table.getByRole('cell')).toHaveText([
      'Allowed any time',
      'Allowed any time',
      'Full refund',
      'Not eligible',
    ]);
    await expect(table.locator('caption')).toBeVisible();
    await expect(table.locator('th[scope=col]')).toHaveCount(3);
    await expect(table.locator('th[scope=row]')).toHaveCount(2);
  });

  test('on a phone the tables stack into small cards: every cell keeps its column label', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 10);
    const table = q.getByRole('table');
    // act
    const rows = table.getByRole('row');
    const box = await table.boundingBox();
    // assert: the column headings are replaced by a label on each cell, and the table fits the screen
    await expect(table.locator('thead')).toHaveCSS('position', 'absolute'); // sr-only
    await expect(table.getByRole('cell').first()).toHaveAttribute('data-label', 'Train');
    await expect(table.getByRole('cell').nth(1)).toHaveAttribute('data-label', 'Other modes');
    expect(await rows.count()).toBe(3); // header + traffic + customs
    expect(box!.width).toBeLessThanOrEqual(390);
    const first = await table.getByRole('row').nth(1).boundingBox();
    const cell = await table.getByRole('row').nth(1).getByRole('cell').first().boundingBox();
    expect(cell!.width).toBeLessThanOrEqual(first!.width);
  });

  test('timeslots: counts come from the table, and the real table is still there', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 8);
    // act
    const rail = q.getByRole('img', { name: /SG -> JB: 13 timeslots/ });
    const table = q.getByRole('table');
    // assert
    await expect(q.getByTestId('faq-lead')).toHaveText('13 timeslots from SG to JB, 18 from JB to SG.');
    await expect(rail).toHaveAccessibleName(/JB -> SG: 18 timeslots, from 5:00 AM to 10:45 PM/);
    await expect(table.getByRole('row')).toHaveCount(19);
    await expect(table.getByText('12:30 PM')).toBeVisible();
  });

  test('the KTMB ride is a timeline computed from one set of numbers', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 7);
    // act
    const stops = q.locator('figure ol > li');
    // assert
    await expect(q.getByTestId('faq-lead')).toContainText('at least 30 minutes');
    await expect(q.getByTestId('faq-lead')).toContainText('strictly 20 minutes');
    await expect(stops).toHaveCount(4);
    await expect(stops.nth(0)).toContainText('9:15');
    await expect(stops.nth(1)).toContainText('9:25');
    await expect(stops.nth(1)).toContainText('9:45');
    await expect(stops.nth(2)).toContainText('9:45');
    await expect(stops.nth(3)).toContainText('9:50');
    // the caveat about the other direction lives in More detail, nothing is dropped
    await q.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    await expect(q.getByText('NOTE: Train from JB-> SG closes')).toBeVisible();
  });

  test('gates: both closing times are on screen and drawn to scale', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 9);
    // act
    const rows = q.locator('ul > li');
    // assert
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Singapore to Johor: 20 minutes before departure');
    await expect(rows.nth(1)).toContainText('Johor to Singapore: 10 minutes before departure');
    const [a, b] = await Promise.all(
      [0, 1].map(async i => {
        const track = rows.nth(i).locator('[aria-hidden=true]').first();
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

  test('data handling: five promises as tiles, both privacy links one tap away', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 6);
    // act
    const tiles = q.getByRole('list', { name: 'How we handle your data' }).getByRole('listitem');
    // assert
    await expect(tiles).toHaveCount(5);
    await expect(q.getByRole('link', { name: 'Read our privacy policy' })).toHaveAttribute('href', '/privacy');
    await expect(q.getByRole('link', { name: /KTMB's privacy policy/ })).toHaveAttribute('target', '_blank');
    await q.locator('details').filter({ hasText: 'More detail' }).locator('summary').click();
    await expect(
      q.getByText('No personal identifiable information is allowed to be accessed by internal staff'),
    ).toBeVisible();
  });
});

test.describe('FAQ: charged-vs-refunded toggle', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('flips the diagram both ways, with buttons that report their state', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 3);
    const unsecured = q.getByRole('button', { name: 'Not secured yet', exact: true });
    const secured = q.getByRole('button', { name: 'Secured', exact: true });
    const diagram = q.getByTestId('refund-diagram');
    // assert: starts on "not secured yet"
    await expect(unsecured).toHaveAttribute('aria-pressed', 'true');
    await expect(secured).toHaveAttribute('aria-pressed', 'false');
    await expect(diagram).toContainText('Full refund');
    await expect(q.getByRole('status')).toHaveText('Cancel now and you get a full refund.');
    // act: secured
    await secured.click();
    // assert
    await expect(secured).toHaveAttribute('aria-pressed', 'true');
    await expect(unsecured).toHaveAttribute('aria-pressed', 'false');
    await expect(diagram).toContainText('Not eligible');
    await expect(diagram).toContainText('Allowed any time'); // cancelling is always possible
    await expect(q.getByRole('status')).toHaveText('Cancel now and the ticket is cancelled, but not refunded.');
    // act: and back
    await unsecured.click();
    await expect(diagram).toContainText('Full refund');
    await expect(diagram).not.toContainText('Not eligible');
  });

  test('works from the keyboard', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 3);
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
    const q = await open(page, 3);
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

  test('tap targets are at least 44px and no text is below 14px', async ({ page }) => {
    // arrange
    await page.goto('/');
    await openAll(page);
    // act
    const report = await page.evaluate(() => {
      const small: string[] = [];
      const tiny: string[] = [];
      document.querySelectorAll('#faq summary, #faq button, #faq a').forEach(el => {
        const r = el.getBoundingClientRect();
        // inline links inside a sentence are not stand-alone targets; blocks, buttons and summaries are
        const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
        if (!inline && r.height < 43.5)
          small.push(`${el.tagName} ${r.height.toFixed(1)} ${(el.textContent ?? '').trim().slice(0, 30)}`);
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

test.describe('FAQ: motion', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('with reduced motion nothing in the FAQ animates', async ({ page }) => {
    // arrange (the Playwright config runs with reduced motion on)
    await page.goto('/');
    const q = await open(page, 3);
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
      const q = await open(page, 3);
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
      heading: 'Soalan Lazim',
      cancelLead: 'Anda boleh membatalkan tiket pada bila-bila masa.',
      toggle: 'Belum diamankan',
      more: 'Butiran lanjut',
      time: /9:15/,
    },
    {
      locale: 'zh' as const,
      heading: 'FAQ',
      cancelLead: '您可以随时取消车票。',
      toggle: '尚未锁定',
      more: '更多详情',
      time: /9:15/,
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
      // no English left in the new copy
      const text = await faq(page).innerText();
      for (const english of ['More detail', 'Not secured yet', 'Allowed any time', 'AI predicts', 'Unpredictable']) {
        expect(text, english).not.toContain(english);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(
        0,
      );
    });
  }

  test('ms: the timeline and rails use the locale clock and translated labels', async ({ page, baseURL }) => {
    // arrange
    await setLocale(page, baseURL, 'ms');
    await page.goto('/');
    // act
    const q = await open(page, 7);
    // assert
    await expect(q.getByTestId('faq-lead')).toContainText('sekurang-kurangnya 30 minit');
    await expect(q.locator('figure ol > li').first()).toContainText(/9:15/);
  });

  test('zh: refund toggle works and speaks Chinese', async ({ page, baseURL }) => {
    // arrange
    await setLocale(page, baseURL, 'zh');
    await page.goto('/');
    const q = await open(page, 3);
    // act
    await q.getByRole('button', { name: '已锁定', exact: true }).click();
    // assert
    await expect(q.getByRole('status')).toHaveText('现在取消，车票会被取消，但不予退款。');
    await expect(q.getByTestId('refund-diagram')).toContainText('不予退款');
  });
});

test.describe('FAQ: desktop layout', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('the flow is a row of four, the tables are plain tables, nothing overflows', async ({ page }) => {
    // arrange
    await page.goto('/');
    const q = await open(page, 0);
    // act
    const items = q.getByRole('list', { name: /four steps/i }).getByRole('listitem');
    const boxes = await Promise.all([0, 1, 2, 3].map(i => items.nth(i).boundingBox()));
    // assert: same row, left to right
    for (let i = 1; i < 4; i++) {
      expect(Math.abs(boxes[i]!.y - boxes[0]!.y)).toBeLessThan(2);
      expect(boxes[i]!.x).toBeGreaterThan(boxes[i - 1]!.x);
    }
    await openAll(page);
    const table = questions(page).nth(4).getByRole('table');
    await expect(table.locator('thead')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
