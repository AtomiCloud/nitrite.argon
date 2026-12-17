import { expect, type Locator, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Before/after screenshots of EVERY place a date is picked (docs/screens/date-picker-v2/<usage>/).
 *   SHOT_PHASE=before|after AUTH_MOCK_ROLES=admin,owner pnpm exec playwright test --project=screens tests/e2e/date-picker.screens.spec.ts
 * "before" runs against the old native/Calendar pickers (selectors below), "after" against the shared DatePicker.
 */
const phase = process.env.SHOT_PHASE;
test.skip(!phase, 'set SHOT_PHASE=before|after');
const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
test.skip(!roles.includes('admin') || !roles.includes('owner'), 'needs AUTH_MOCK_ROLES=admin,owner');

const sizes = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

const DIR = 'docs/screens/date-picker-v2';
const AFTER = '[data-slot=date-picker-trigger]';
const date = sgtDate(3);
const flow = `date=${date}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

type Usage = {
  name: string;
  path: string;
  /** steps after navigation that make the trigger visible */
  prepare?: (page: Page) => Promise<void>;
  /** the trigger as it is today (before) */
  before: (page: Page) => Locator;
  /** the picker lives in a dialog */
  dialog?: boolean;
  /** nth `after` trigger (default 0) */
  nth?: number;
};

const USAGES: Usage[] = [
  {
    name: 'schedules',
    path: `/schedules?date=${date}&direction=WToJ`,
    before: p => p.getByTestId('date-picker-trigger'),
  },
  {
    name: 'bookings-filter',
    path: '/bookings',
    prepare: async p => {
      const trigger = p.getByTestId('filter-date');
      // on phones the filters fold behind a toggle that only works once React has hydrated
      const toggle = p.getByTestId('filters-toggle');
      await expect(async () => {
        if (!(await trigger.isVisible())) await toggle.click({ timeout: 1000 });
        await expect(trigger).toBeVisible({ timeout: 1000 });
      }).toPass();
    },
    before: p => p.getByTestId('filter-date'),
  },
  {
    name: 'passenger-passport-expiry',
    path: '/passengers',
    prepare: async p => {
      await p.getByTestId('create-passenger').first().click();
    },
    before: p => p.getByRole('dialog').getByRole('button', { name: /Passport expiry/i }),
  },
  {
    name: 'checkout-passport-expiry',
    path: `/bookings/purchase?${flow}`,
    before: p => p.getByRole('button', { name: /Passport expiry/i }).first(),
  },
  {
    name: 'discount-travel-date',
    path: '/discounts',
    prepare: async p => {
      await p.getByTestId('discount-create').first().click();
      await p
        .getByRole('dialog')
        .getByRole('switch', { name: /Travel date/i })
        .click();
    },
    before: p => p.getByRole('dialog').getByRole('button', { name: /Travel date/i }),
  },
  {
    name: 'costs-policy-travel-date',
    path: '/costs',
    prepare: async p => {
      await p
        .getByRole('button', { name: /new policy|add policy|create/i })
        .first()
        .click();
      await p
        .getByRole('dialog')
        .getByRole('switch', { name: /Travel date/i })
        .click();
    },
    before: p => p.getByRole('dialog').getByRole('button', { name: /Travel date/i }),
  },
  { name: 'pnl-from', path: '/pnl', before: p => p.locator('input[type=date]').nth(0), nth: 0 },
  { name: 'pnl-to', path: '/pnl', before: p => p.locator('input[type=date]').nth(1), nth: 1 },
  { name: 'partners-from', path: '/partners', before: p => p.locator('input[type=date]').nth(0), nth: 0 },
  { name: 'stats-from', path: '/stats', before: p => p.locator('input[type=date]').nth(0), nth: 0 },
  { name: 'analysis-from', path: '/analysis', before: p => p.locator('input[type=date]').nth(0), nth: 0 },
  { name: 'transactions-from', path: '/transactions', before: p => p.getByRole('button', { name: /^Date range / }) },
  {
    name: 'withdrawals-from',
    path: '/withdrawals',
    prepare: async p => {
      // the date filters sit in the collapsed "more filters" section
      if (!(await p.getByRole('button', { name: /^Date range / }).isVisible()))
        await p.locator('details > summary').first().click();
    },
    before: p => p.getByRole('button', { name: /^Date range / }),
  },
  {
    name: 'fee-effective-from',
    path: '/fees',
    dialog: true,
    prepare: async p => {
      await p.getByTestId('fee-add-Deposit').click();
    },
    before: p => p.getByTestId('fee-add-effectiveAt'),
  },
  {
    name: 'fx-effective-from',
    path: '/analysis',
    dialog: true,
    prepare: async p => {
      await p
        .getByRole('navigation', { name: 'Sales Analysis' })
        .getByRole('button', { name: 'FX rates', exact: true })
        .click();
      await p.getByRole('button', { name: 'Add rate', exact: true }).click();
    },
    before: p => p.getByRole('dialog').locator('input[type=datetime-local]'),
  },
  {
    name: 'milestone-date',
    path: '/stats',
    dialog: true,
    prepare: async p => {
      await p.getByRole('button', { name: 'Manage milestones' }).click();
    },
    before: p => p.getByRole('dialog').locator('input[type=date]'),
  },
  { name: 'landing-hero', path: '/', before: p => p.locator('input[type=date]').first() },
];

async function shoot(page: Page, usage: Usage, size: (typeof sizes)[number]) {
  await page.setViewportSize({ width: size.width, height: size.height });
  await page.goto(usage.path);
  await usage.prepare?.(page);
  const trigger =
    phase === 'before'
      ? usage.before(page)
      : (usage.dialog ? page.getByRole('dialog') : page).locator(AFTER).nth(usage.nth ?? 0);
  await expect(trigger).toBeVisible();
  await trigger.scrollIntoViewIfNeeded();
  // The native <input type=date> popup is browser chrome (never captured), so "before" shows the field.
  if (
    phase === 'after' ||
    usage.name === 'schedules' ||
    usage.name === 'bookings-filter' ||
    /expiry|travel-date/.test(usage.name)
  ) {
    await trigger.click();
    await page.waitForTimeout(400);
  } else {
    await trigger.focus();
  }
  await mkdir(`${DIR}/${usage.name}`, { recursive: true });
  await page.screenshot({ path: `${DIR}/${usage.name}/${phase}-${size.name}.png` });
}

for (const usage of USAGES) {
  for (const size of sizes) {
    test(`${phase} ${usage.name} ${size.name}`, async ({ page }) => {
      await shoot(page, usage, size);
    });
  }
}
