import { expect, type Locator, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { detect } from './fit-detect';
import { ADMIN_RUN, pickSavedPassenger, sgtDate } from './helpers';

/**
 * "No overflow, no clipping" sweep. The owner, on a 中文 phone menu whose 跟随系统 ran out of its pill: "can you not
 * make these kind of mistakes". So every page a visitor, a customer and (on the admin run) staff can open, and every
 * menu / sheet / dialog its buttons open (two levels deep), in en, ms and zh, at 320, 390, 768 and 1440px, light and
 * dark, must have nothing that fit-detect.ts reports: no text wider than its box or out of it (unless cut on purpose
 * with an ellipsis and a title), nothing past what clips it, its menu/dialog or the screen, no page scrolling sideways,
 * no two tap targets on top of each other. Something meant to bleed (painted art) is marked `data-fit-ignore`.
 *
 * Every button that opens a dialog says so (`aria-haspopup`), which is how the sweep finds it; each must open something
 * and close again on Escape. The surfaces a page must offer are listed with it, so one that stops being found fails.
 * Each page must really be the page asked for (not a redirect, a 404 or an error state), in the language asked for.
 *
 * Some surfaces only appear after the user does something: a checkout's confirmation (a passenger and a way to pay
 * first), the phone's collapsed booking filters and the time picker a direction brings, the fee queue's cancel dialog
 * (rows ticked first). A page's `prep` does those steps, then the page is checked and swept again, and the surfaces it
 * opens by hand (Review) must open a popup.
 *
 * The tests run in parallel mode so CI's shards share them one by one. The theme control the owner showed has its own
 * focused test at 320, 360 and 390px.
 *
 * Contact sheet of the menus (zh, ms at 320 and 390): FIT_SHOTS=1 pnpm exec playwright test tests/e2e/i18n-fit.spec.ts
 * writes docs/screens/i18n-fit/ (run it again with AUTH_MOCK_ROLES=admin,owner for the staff menus).
 */
test.describe.configure({ mode: 'parallel' });

const LOCALES = ['en', 'ms', 'zh'] as const;
const WIDTHS = [320, 390, 768, 1440] as const;
const SHOTS = !!process.env.FIT_SHOTS;
const SHOT_DIR = 'docs/screens/i18n-fit';

const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const date = sgtDate(3);
const flow = `date=${date}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

type Prep = (
  page: Page,
  /** `probe(label, trigger)`: click it, a popup must open; check it and close it. `resweep()`: check the page again
   * and open the triggers not opened yet */
  ctx: { probe: (label: string, trigger: Locator) => Promise<void>; resweep: () => Promise<void> },
) => Promise<void>;
/** [name, path, what that page must let you open (selectors of the triggers), steps that reveal more surfaces] */
type Route = [string, string, string[]?, Prep?];

/** Pick a saved passenger, then Review with each way to pay on offer: the confirmation must open. Never booked. */
const confirmCheckout: Prep = async (page, { probe }) => {
  await pickSavedPassenger(page, 'TAN AH KOW');
  const review = page.getByTestId('review').filter({ visible: true });
  if (!(await page.getByTestId('pay-method').isVisible())) return probe('confirm', review);
  for (const m of ['wallet', 'card']) {
    await page.getByTestId(`method-${m}`).click({ timeout: 5000 });
    await probe(`confirm-${m}`, review);
  }
};
/** Open the phone's collapsed filters and choose a direction (that brings the time picker), then sweep again. */
const openFilters: Prep = async (page, { resweep }) => {
  const toggle = page.getByTestId('filters-toggle');
  if (await toggle.isVisible()) await toggle.click({ timeout: 5000 });
  await page.getByTestId('filter-direction').getByRole('radio').first().click({ timeout: 5000 });
  await expect(page.getByTestId('filter-time')).toBeVisible();
  await settle(page);
  await resweep();
};
/** Tick the first queued change of each fee: its cancel button wakes up, then sweep again. */
const tickFeeQueue: Prep = async (page, { resweep }) => {
  const rows = page.getByTestId('fee-queue-row');
  await expect(rows.first()).toBeVisible();
  await rows.first().getByRole('checkbox').click({ timeout: 5000 });
  await resweep();
};
const FILTERS = ['filter-date', 'filter-sort', 'filter-time'].map(id => `[data-testid="${id}"]`);
const PUBLIC: Route[] = [
  ['landing', '/', ['[data-testid="preferences-menu"]']],
  ['terms', '/terms'],
  ['policy', '/policy'],
  ['privacy', '/privacy'],
  ['sign-in-unavailable', '/sign-in/unavailable'],
  ['card-updated', '/card/updated?t=mock-email-token'],
  ['not-found', '/this-page-does-not-exist'],
];
const CUSTOMER: Route[] = [
  ['landing-in', '/', ['[data-testid="account-menu"], [data-testid="tabbar-account"]']],
  ['schedules-in', `/schedules?date=${date}&direction=WToJ`],
  ['purchase', `/bookings/purchase?${flow}`, [], confirmCheckout],
  ['purchase-success', `/bookings/purchase/success?${flow}&booking=${booking(1)}`],
  ['bookings', '/bookings', FILTERS, openFilters],
  ['booking-detail', `/bookings/${booking(2)}`],
  ['passengers', '/passengers'],
  ['wallet-detail', '/wallets/w-0001'],
  ['deposit', '/wallets/deposit', ['[data-testid="deposit-amount"]']],
  ['deposit-success', '/wallets/deposit/success'],
  ['deposit-cancel', '/wallets/deposit/cancel'],
  ['deposit-failed', '/wallets/deposit/failed'],
  ['withdrawals', '/withdrawals'],
  ['withdrawal-detail', '/withdrawals/wd-processing'],
  ['transactions', '/transactions'],
  ['transaction-detail', '/transactions/tx-deposit'],
  ['profile', '/profile'],
  ['payment-methods', '/payment-methods'],
];
/** a signed-in viewer with no account yet */
const NEW_USER: Route[] = [['register', '/register']];
const STAFF: Route[] = [
  ['wallets', '/wallets'],
  ['wallet-detail-staff', '/wallets/w-0001'],
  ['withdrawal-detail-staff', '/withdrawals/wd-processing'],
  ['transaction-detail-staff', '/transactions/tx-deposit'],
  ['bookings-other', '/bookings?userId=mock-user-0002', ['[data-testid="reveal-details"]', ...FILTERS], openFilters],
  ['purchase-staff', `/bookings/purchase?${flow}`, [], confirmCheckout],
  ['users', '/users'],
  ['user-detail', '/users/u-0002-aaaa-bbbb-cccc', ['[data-testid="role-add"]']],
  ['pii-access-log', '/pii-access-log'],
  ['discounts', '/discounts'],
  ['costs', '/costs'],
  [
    'fees',
    '/fees',
    [
      ...['Withdrawal', 'Deposit', 'Termination'].map(t => `[data-testid="fee-add-${t}"]`),
      '[data-testid="fee-cancel-selected-Withdrawal"]',
    ],
    tickFeeQueue,
  ],
  ['stats', '/stats'],
  ['analysis', '/analysis'],
  ['pnl', '/pnl?from=01-11-2026&to=30-11-2026'],
  ['partners', '/partners?from=11-2026&to=11-2026'],
  ['partner-invoices', '/partners/invoices'],
];

const POPUP = '[role="dialog"]:not([aria-hidden="true"]),[role="alertdialog"],[role="menu"],[role="listbox"]';
const TRIGGERS = 'button[aria-haspopup], [role="combobox"]';

/** Ready to measure: the page's requests are done (or it is long-polling: then 3s is enough) and its fonts are in. */
async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
}

async function check(page: Page, where: string, root: string | null): Promise<string[]> {
  const found: string[] = [];
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    // the theme follows the system: the page really is in this scheme before it is measured
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')), {
        message: `${where}: the page did not switch to ${scheme}`,
      })
      .toBe(scheme === 'dark');
    for (const i of await page.evaluate(detect, root))
      found.push(`${where} [${scheme}] ${i.kind}: ${i.what} — ${i.detail}`);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return [...new Set(found)];
}

/**
 * How many menus / dialogs are open (a nested one adds to the count). A dialog stays counted while a select inside it
 * hides it from screen readers (aria-hidden) for as long as its list is open.
 */
const openCount = (page: Page) =>
  page.evaluate(
    sel =>
      [...document.querySelectorAll(sel)].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility === 'visible';
      }).length,
    '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]',
  );

async function shot(pop: Locator, name: string) {
  // the contact sheet is zh and ms at phone widths
  if (!/-(zh|ms)-(320|390)-/.test(name)) return;
  await mkdir(SHOT_DIR, { recursive: true });
  await pop.screenshot({ path: `${SHOT_DIR}/${name}.png`, animations: 'disabled' });
}

/** what makes a trigger the same control: its test id (a row's own id stripped) and its name */
const keyOf = async (t: Locator, name: string) =>
  `${((await t.getAttribute('data-testid', { timeout: 2000 })) ?? '').replace(/[-_](?:[0-9a-f]{8}[0-9a-f-]*|[a-z]*\d[\w-]*)$/i, '')}|${name}`;

const nameOf = async (t: Locator, i: number) =>
  ((await t.getAttribute('aria-label', { timeout: 2000 })) ?? (await t.innerText({ timeout: 2000 })).trim())
    .replace(/\s+/g, ' ')
    .slice(0, 30) || `trigger-${i + 1}`; // an icon button with no words of its own

/**
 * Open every menu / sheet / dialog trigger inside `scope` (the page, or an open popup) and check what it opens, then go
 * further in (`depth` more levels). Each trigger must open something new, and Escape must close it again. A trigger
 * that repeats (the same test id and name: the "Edit" on every row) is opened once; `names` carries what was opened at
 * this level across sweeps of the same page. Each of `required` (selectors) that a trigger which opened matches is
 * added to `opened`.
 */
async function sweepTriggers(
  page: Page,
  scope: Locator,
  where: string,
  tag: string,
  depth: number,
  required: string[],
  opened: Set<string>,
  names = new Set<string>(),
): Promise<string[]> {
  const found: string[] = [];
  const triggers = scope.locator(TRIGGERS);
  const count = await triggers.count();
  for (let i = 0; i < count; i++) {
    const t = triggers.nth(i);
    if (!(await t.isVisible()) || !(await t.isEnabled({ timeout: 2000 }))) continue;
    // tooling drawn in a shadow root (the Next.js dev tools button in dev) is not the app
    if (await t.evaluate(el => el.getRootNode() !== document, undefined, { timeout: 2000 })) continue;
    const name = await nameOf(t, i);
    const key = await keyOf(t, name);
    if (names.has(key)) continue;
    names.add(key);
    const id = `${where} › ${name}`;
    // which of the required triggers this is, asked now while it is surely on the page
    const is = await t.evaluate((el, sels) => sels.filter(sel => el.matches(sel)), required, { timeout: 2000 });
    const before = await openCount(page);
    await t.click({ timeout: 5000 });
    await expect
      .poll(() => openCount(page), { message: `${id}: opened nothing`, timeout: 3000 })
      .toBeGreaterThan(before);
    await page.waitForTimeout(300); // the open animation
    for (const sel of is) opened.add(sel);
    if (process.env.FIT_DEBUG) console.log(`FIT open ${id} (${depth})`);
    const pop = page.locator(POPUP).last();
    found.push(...(await check(page, id, POPUP)));
    // the same words on a different control (each fee's own Add): its test id keeps the shots apart
    const same = [...names].some(k => k !== key && k.endsWith(`|${name}`));
    const label = same ? `${name}-${key.split('|')[0]}` : name;
    if (SHOTS) await shot(pop, `${tag}-${label}`.replace(/[^\p{L}\p{N}-]+/gu, '-'));
    if (depth > 0) found.push(...(await sweepTriggers(page, pop, id, `${tag}-${name}`, depth - 1, required, opened)));
    await page.keyboard.press('Escape');
    await expect.poll(() => openCount(page), { message: `${id}: Escape did not close it`, timeout: 3000 }).toBe(before);
    await page.waitForTimeout(150);
  }
  return found;
}

async function sweepPage(
  page: Page,
  [name, path, required = [], prep]: Route,
  locale: string,
  width: number,
  tag: string,
) {
  const res = await page.goto(path);
  await settle(page);
  // the page asked for, in the language asked for, not a redirect, a 404 or an error state (asked once it has settled,
  // so a late error is not measured as the page)
  expect(new URL(page.url()).pathname, `${name}: landed elsewhere`).toBe(new URL(path, page.url()).pathname);
  await expect(page.locator('html'), `${name}: not in ${locale}`).toHaveAttribute('lang', locale);
  if (name === 'not-found') {
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId('not-found')).toBeVisible();
  } else {
    expect(res?.status(), `${name}: HTTP status`).toBeLessThan(400);
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.getByTestId('not-found')).toHaveCount(0);
    await expect(page.getByTestId('problem-state')).toHaveCount(0);
  }
  const where = `${name} (${locale}, ${width}px)`;
  const opened = new Set<string>();
  const names = new Set<string>();
  const sweep = async () => [
    ...(await check(page, where, null)),
    ...(await sweepTriggers(page, page.locator('body'), where, `${tag}-${name}`, 2, required, opened, names)),
  ];
  const found = await sweep();
  if (prep)
    await prep(page, {
      resweep: async () => void found.push(...(await sweep())),
      probe: async (label, trigger) => {
        const id = `${where} › ${label}`;
        const before = await openCount(page);
        await trigger.click({ timeout: 5000 });
        await expect
          .poll(() => openCount(page), { message: `${id}: opened nothing`, timeout: 5000 })
          .toBeGreaterThan(before);
        await page.waitForTimeout(300);
        found.push(...(await check(page, id, POPUP)));
        if (SHOTS) await shot(page.locator(POPUP).last(), `${tag}-${name}-${label}`.replace(/[^\p{L}\p{N}-]+/gu, '-'));
        await page.keyboard.press('Escape');
        await expect
          .poll(() => openCount(page), { message: `${id}: Escape did not close it`, timeout: 3000 })
          .toBe(before);
      },
    });
  // what this page must let you open was found and opened
  for (const sel of required) if (!opened.has(sel)) found.push(`${where}: never opened ${sel}`);
  expect(found, found.join('\n')).toEqual([]);
}

for (const locale of LOCALES)
  for (const width of WIDTHS) {
    const phone = width < 768;
    test.describe(`fit ${locale} ${width}px`, () => {
      test.beforeEach(async ({ page, baseURL }, info) => {
        test.skip(
          phone !== (info.project.name === 'mobile'),
          'phone widths run on the mobile project, wide on desktop',
        );
        test.setTimeout(4 * 60_000);
        await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
        await page.setViewportSize({ width, height: phone ? 800 : 900 });
      });

      for (const route of PUBLIC)
        test(`signed out: ${route[0]} and its menus`, async ({ page, baseURL }) => {
          test.skip(ADMIN_RUN, 'the customer pass covers it');
          await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-anon-fit', url: baseURL! }]);
          await sweepPage(page, route, locale, width, `out-${locale}-${width}`);
        });

      for (const route of NEW_USER)
        test(`new user: ${route[0]}`, async ({ page, baseURL }) => {
          test.skip(ADMIN_RUN, 'the customer pass covers it');
          await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-new-user', url: baseURL! }]);
          await sweepPage(page, route, locale, width, `new-${locale}-${width}`);
        });

      for (const route of CUSTOMER)
        test(`signed in: ${route[0]}, its menus and dialogs`, async ({ page }) => {
          test.skip(ADMIN_RUN, 'the customer pass covers it');
          await sweepPage(page, route, locale, width, `in-${locale}-${width}`);
        });

      for (const route of STAFF)
        test(`staff: ${route[0]}, its menus and dialogs`, async ({ page }) => {
          test.skip(!ADMIN_RUN, 'needs AUTH_MOCK_ROLES=admin,owner');
          await sweepPage(page, route, locale, width, `staff-${locale}-${width}`);
        });
    });
  }

/**
 * The control the owner showed: the theme picker in the phone settings menu (signed out) and in the account sheet
 * (signed in), at 320, 360 and 390px. With each option selected in turn: every option has words, its words sit inside
 * its segment, and the segment (so its raised outline) sits inside the track.
 */
const THEME_WORDS = {
  en: ['Light', 'Dark', 'System'],
  ms: ['Cerah', 'Gelap', 'Sistem'],
  zh: ['浅色', '深色', '跟随系统'],
} as const;
for (const locale of LOCALES)
  for (const width of [320, 360, 390] as const)
    test(`theme control fits: ${locale} ${width}px, signed out and in`, async ({ page, baseURL }, info) => {
      test.skip(info.project.name !== 'mobile' || ADMIN_RUN, 'phones, customer pass');
      test.setTimeout(90_000);
      await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
      await page.setViewportSize({ width, height: 800 });
      for (const signedIn of [false, true]) {
        if (signedIn) await page.context().clearCookies({ name: 'ss-mock-user' });
        else await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-anon-fit', url: baseURL! }]);
        await page.goto('/');
        await settle(page);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await page.getByTestId(signedIn ? 'tabbar-account' : 'preferences-menu').click();
        const picker = page.locator(POPUP).last().getByTestId('theme-picker');
        await expect(picker).toBeVisible();
        const options = picker.getByRole('radio');
        await expect(options).toHaveText(THEME_WORDS[locale]);
        for (let pick = 0; pick < 3; pick++) {
          await options.nth(pick).click();
          await expect(options.nth(pick)).toHaveAttribute('data-state', 'on');
          const problems = await picker.evaluate(group => {
            const out: string[] = [];
            const g = group.getBoundingClientRect();
            for (const item of group.querySelectorAll('[role="radio"]')) {
              const r = item.getBoundingClientRect();
              const label = (item.textContent ?? '').trim();
              if (!label) out.push('an option with no words');
              if (r.left < g.left - 1 || r.right > g.right + 1) out.push(`"${label}": segment out of the track`);
              const cs = getComputedStyle(item);
              const left = r.left + parseFloat(cs.paddingLeft);
              const right = r.right - parseFloat(cs.paddingRight);
              const range = document.createRange();
              range.selectNodeContents(item);
              for (const line of range.getClientRects())
                if (line.width > 0 && (line.left < left - 1 || line.right > right + 1 || line.bottom > r.bottom))
                  out.push(`"${label}": words out of its segment`);
            }
            return [...new Set(out)];
          });
          expect(problems, `${locale} ${width}px, ${signedIn ? 'account sheet' : 'settings menu'}`).toEqual([]);
        }
        await options.nth(2).click(); // back to following the system
        await page.keyboard.press('Escape');
      }
    });
