import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Before / after screenshots for the primitives review-fixes PR (docs/screens/mobbin-primitives-fixes/<change>/).
 *   MBPRIM=before|after pnpm exec playwright test --project=screens tests/e2e/mobbin-primitives-fixes-screens.spec.ts
 * Desktop 1440x1000 and phone 390x844 (one shot is a 320px phone). For CJK glyphs run with a CJK font in FONTCONFIG_FILE.
 */
const phase = process.env.MBPRIM;
test.skip(!phase, 'set MBPRIM=before or MBPRIM=after');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/mobbin-primitives-fixes';
const date = sgtDate(3);

type Size = { name: string; width: number; height: number };
const DESKTOP: Size = { name: 'desktop', width: 1440, height: 1000 };
const PHONE: Size = { name: 'phone', width: 390, height: 844 };
const PHONE_320: Size = { name: 'phone-320', width: 320, height: 700 };

type Shot = {
  name: string;
  path: string;
  sizes?: Size[];
  dark?: boolean;
  cookie?: { name: string; value: string };
  /** crop to one element instead of the viewport */
  section?: string;
  act?: (page: Page) => Promise<void>;
};

const failCopy = (p: Page) =>
  p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    document.execCommand = () => false;
  });

const SHOTS: Shot[] = [
  { name: 'segments', path: '/ui-gallery', section: '#g-segments', sizes: [DESKTOP, PHONE] },
  { name: 'segments-dark', path: '/ui-gallery', section: '#g-segments', dark: true, sizes: [DESKTOP, PHONE] },
  { name: 'fields-dark', path: '/ui-gallery', section: '#g-fields', dark: true, sizes: [DESKTOP, PHONE] },
  {
    name: 'segments-zh',
    path: '/ui-gallery',
    section: '#g-segments',
    cookie: { name: 'locale', value: 'zh' },
    sizes: [PHONE],
  },
  {
    name: 'loading',
    path: '/ui-gallery',
    section: '#g-buttons',
    sizes: [DESKTOP, PHONE],
    act: async p => {
      await p.getByTestId('g-load').click();
      await expect(p.getByTestId('g-load')).toHaveAttribute('aria-busy', 'true');
    },
  },
  {
    name: 'copy-failed',
    path: '/ui-gallery',
    section: '#g-copy',
    sizes: [DESKTOP, PHONE],
    act: async p => {
      await failCopy(p);
      await p.getByRole('button', { name: /copy ticket number/i }).click();
      // room under the section for the failure tag, which hangs below the button
      await p.locator('#g-copy').evaluate(el => ((el as HTMLElement).style.paddingBottom = '72px'));
      await p.waitForTimeout(300);
    },
  },
  {
    name: 'date-picker-320',
    path: `/schedules?date=${date}&direction=WToJ`,
    sizes: [PHONE_320, PHONE],
    act: p => p.getByTestId('date-picker-trigger').first().click(),
  },
  { name: 'date-field-schedules', path: `/schedules?date=${date}&direction=WToJ`, sizes: [DESKTOP, PHONE] },
];

test(`mobbin primitives fixes screens (${phase})`, async ({ page, context, baseURL }) => {
  test.setTimeout(900_000);
  await mkdir(DIR, { recursive: true });
  const problems: string[] = [];
  for (const shot of SHOTS) {
    for (const s of shot.sizes ?? [DESKTOP, PHONE]) {
      try {
        await context.clearCookies();
        if (shot.cookie) await context.addCookies([{ ...shot.cookie, url: baseURL! }]);
        await page.emulateMedia({ colorScheme: shot.dark ? 'dark' : 'light' });
        await page.setViewportSize({ width: s.width, height: s.height });
        await page.goto(shot.path);
        await expect(page.locator('main, body').first()).toBeVisible();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await page.waitForTimeout(600);
        if (shot.section) await page.addStyleTag({ content: '.fixed.bottom-0, header { display: none !important; }' });
        if (shot.act) await shot.act(page);
        await page.waitForTimeout(400);
        await mkdir(`${DIR}/${shot.name}`, { recursive: true });
        const path = `${DIR}/${shot.name}/${phase}-${s.name}.png`;
        if (shot.section) await page.locator(shot.section).screenshot({ path, animations: 'disabled' });
        else await page.screenshot({ path, animations: 'disabled' });
      } catch (e) {
        problems.push(`${s.name} ${shot.name}: ${(e as Error).message.split('\n')[0]}`);
      }
    }
  }
  expect(problems).toEqual([]);
});
