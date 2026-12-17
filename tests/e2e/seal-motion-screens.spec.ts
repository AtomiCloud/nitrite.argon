import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { loadLazy, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Seal (mascot) screenshots of every place the seal appears, for the seal-motion PR
 * (docs/screens/seal-motion/<usage>/<phase>-<size>.png). Motion is ON here (unlike the
 * other specs) so entrances run; then the seal animations are frozen at their rest frame so before and after
 * compare like with like (the motion itself is in the recordings and previews).
 *   SEAL_SHOTS=after pnpm exec playwright test --project=screens tests/e2e/seal-motion-screens.spec.ts
 */
const phase = process.env.SEAL_SHOTS;
test.skip(!phase, 'set SEAL_SHOTS=before|after');
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const date = sgtDate(3);
const flow = `date=${date}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;

/** [usage, path, which seal (CSS selector; first visible match), optional setup] */
const USAGES: [string, string, string, ((page: Page) => Promise<void>)?][] = [
  ['landing-hero', '/', '.mascot[data-mood=wave]'],
  ['landing-why', '/', '.mascot[data-mood=idle]'],
  ['landing-faq', '/', '.mascot[data-mood=worried]'],
  ['landing-cta', '/', '.mascot[data-mood=cheer]'],
  ['purchase-success', `/bookings/purchase/success?${flow}&booking=${booking(1)}`, '.mascot'],
  ['booking-detail', `/bookings/${booking(2)}`, '.mascot'],
  ['deposit-success', '/wallets/deposit/success', '.mascot'],
  ['deposit-failed', '/wallets/deposit/failed', '.mascot'],
  ['footer', '/bookings?status=Cancelled&userId=mock-user-0002', 'footer .mascot'],
  ['empty-trips', '/bookings?status=Recovering&direction=JToW', 'main .mascot'],
  ['profile', '/profile', '.mascot'],
  ['wallets', '/wallets/w-0001', 'main .mascot'], // the user's wallet card (desktop only); /wallets is the admin list
  ['error-booking-missing', `/bookings/${booking(999)}`, '.mascot'],
  ['not-found', '/this-page-does-not-exist', '.mascot'],
  ['sign-in-unavailable', '/sign-in/unavailable', '.mascot'],
  [
    'card-declined',
    '/payment-methods',
    '.mascot',
    async page => {
      await page.request.post(`${ZINC_URL}/__mock/cards/reset`, {
        data: {
          card: { status: 'Invalid', last4: '0002', invalidReason: 'The issuer declined the card (issuer_declined).' },
        },
      });
    },
  ],
];

const sizes = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

/** false when that seal is not shown at this size (e.g. desktop-only art) */
async function centreSeal(page: Page, selector: string) {
  const seal = page.locator(`${selector}:visible`).first();
  if (
    !(await seal.waitFor({ timeout: 8000 }).then(
      () => true,
      () => false,
    ))
  )
    return false;
  await seal.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1600); // entrance + a moment of idle
  // compare like with like: every seal animation frozen at its rest frame (the motion is in the recordings)
  await page.evaluate(() =>
    document.getAnimations().forEach(a => {
      const el = (a.effect as KeyframeEffect | null)?.target as Element | null;
      if (!el?.closest('.mascot')) return;
      // one-shots (entrance, settle, sparkle burst, fade-in) end at their rest pose; loops rewind to theirs
      if (a instanceof CSSTransition || a.effect?.getTiming().iterations !== Infinity) return a.finish();
      a.pause();
      a.currentTime = 0;
    }),
  );
  await page.waitForTimeout(80);
  return true;
}

test('seal at every usage', async ({ page, baseURL }) => {
  test.setTimeout(900_000);
  const only = process.env.SEAL_ONLY?.split(',');
  for (const [usage, path, selector, setup] of USAGES) {
    if (only && !only.includes(usage)) continue;
    await mkdir(`docs/screens/seal-motion/${usage}`, { recursive: true });
    if (setup) await setup(page);
    for (const s of sizes) {
      await page.setViewportSize({ width: s.width, height: s.height });
      await page.goto(path);
      await expect(page.locator('main, body').first()).toBeVisible();
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await loadLazy(page).catch(() => undefined); // a redirect mid-scroll is fine
      if (!(await centreSeal(page, selector))) continue;
      await page.screenshot({ path: `docs/screens/seal-motion/${usage}/${phase}-${s.name}.png` });
    }
  }
  // /register: a signed-in viewer with no zinc account yet
  if (only && !only.includes('register')) return;
  await mkdir('docs/screens/seal-motion/register', { recursive: true });
  await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-new-user', url: baseURL! }]);
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto('/register');
    await expect(page.locator('h1')).toBeVisible();
    await centreSeal(page, '.mascot');
    await page.screenshot({ path: `docs/screens/seal-motion/register/${phase}-${s.name}.png` });
  }
});
