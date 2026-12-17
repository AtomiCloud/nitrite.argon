import { readFileSync } from 'node:fs';
import { copyFile } from 'node:fs/promises';
import { test } from './coverage';

/**
 * Side-by-side composites (BunnyBooker | before | after) of every date-picker usage, rendered
 * with Chromium from the already-taken screenshots:
 *   COMPARE=1 pnpm exec playwright test --project=screens tests/e2e/date-picker.compare.screens.spec.ts
 * BunnyBooker's PNGs come from ../bb-reference/screens and are copied next to ours as bb-<usage>-<size>.png.
 */
test.skip(!process.env.COMPARE, 'set COMPARE=1');

const DIR = 'docs/screens/date-picker-v2';
const BB_DIR = process.env.BB_SCREENS ?? '../bb-reference/screens';

/** usage → BunnyBooker screen that shows the same picker (null = BB has no such field). */
const BB: Record<string, { file: string; note: string }> = {
  schedules: { file: 'schedules-datepicker-open-desktop.png', note: 'BB /schedules' },
  'bookings-filter': { file: 'bookings-filters-date-open-desktop.png', note: 'BB /bookings filter' },
  'passenger-passport-expiry': { file: 'passenger-create-datepicker-open-desktop.png', note: 'BB create passenger' },
  'checkout-passport-expiry': { file: 'purchase-passport-datepicker-open-desktop.png', note: 'BB purchase' },
  'discount-travel-date': { file: 'datepicker-adv-open-desktop.png', note: 'BB calendar (same in discounts)' },
  'costs-policy-travel-date': { file: 'datepicker-adv-open-desktop.png', note: 'BB calendar (same in costs)' },
  'fee-effective-from': { file: 'datepicker-sched-open-desktop.png', note: 'BB calendar (fees use it)' },
  'fx-effective-from': { file: 'datepicker-sched-open-desktop.png', note: 'BB calendar (FX uses it)' },
  'milestone-date': { file: 'datepicker-sched-open-desktop.png', note: 'BB calendar (milestones)' },
  'pnl-from': { file: 'datepicker-sched-open-desktop.png', note: 'BB /pnl uses this calendar' },
  'pnl-to': { file: 'datepicker-sched-open-desktop.png', note: 'BB /pnl uses this calendar' },
  'partners-from': { file: 'datepicker-sched-open-desktop.png', note: 'BB /partners uses this calendar' },
  'stats-from': { file: 'datepicker-sched-open-desktop.png', note: 'BB /stats uses this calendar' },
  'analysis-from': { file: 'datepicker-sched-open-desktop.png', note: 'BB /analysis uses this calendar' },
  'transactions-from': {
    file: 'transactions-range-datepicker-open-desktop.png',
    note: 'BB /transactions (range popover)',
  },
  'withdrawals-from': {
    file: 'transactions-range-datepicker-open-desktop.png',
    note: 'BB /withdrawals (same range popover)',
  },
  'landing-hero': {
    file: 'datepicker-sched-open-desktop.png',
    note: 'BB landing has no date field; its calendar shown',
  },
};

const uri = (path: string) => `data:image/png;base64,${readFileSync(path).toString('base64')}`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

for (const [usage, bb] of Object.entries(BB)) {
  for (const size of [
    { name: 'desktop', width: 1440 },
    { name: 'phone', width: 390 },
  ]) {
    test(`compare ${usage} ${size.name}`, async ({ page }) => {
      const bbFile = bb.file.replace('-desktop.png', `-${size.name}.png`);
      await copyFile(`${BB_DIR}/${bbFile}`, `${DIR}/bb-${usage}-${size.name}.png`);
      const col = (title: string, src: string) =>
        `<figure><figcaption>${esc(title)}</figcaption><img src="${uri(src)}"/></figure>`;
      const w = size.name === 'desktop' ? 1000 : 300;
      const html = `<!doctype html><style>
        body{margin:0;padding:20px;background:#e9edf5;font:600 15px system-ui,sans-serif;color:#15295a;display:flex;gap:20px;align-items:flex-start;width:max-content}
        figure{margin:0;width:${w}px;background:#fff;border-radius:12px;padding:12px;box-shadow:0 1px 4px #0003}
        figcaption{padding:2px 4px 10px}
        img{width:100%;display:block;border-radius:6px;border:1px solid #d5dbe8}
      </style>
      ${col(`BunnyBooker · ${bb.note}`, `${BB_DIR}/${bbFile}`)}
      ${col('Before (SnatcherSeal)', `${DIR}/${usage}/before-${size.name}.png`)}
      ${col('After (shared DatePicker)', `${DIR}/${usage}/after-${size.name}.png`)}`;
      await page.setContent(html);
      await page.waitForLoadState('load');
      await page.screenshot({ path: `${DIR}/${usage}/compare-${size.name}.png`, fullPage: true });
    });
  }
}
