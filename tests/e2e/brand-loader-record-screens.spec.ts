import { expect, type Browser, type Page } from '@playwright/test';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { test } from './coverage';
import { pickDay } from './helpers';
import { slowZinc } from './loading-helpers';

/**
 * Evidence for the brand-loader PR (docs/screens/brand-loader/), with motion ON:
 *   BRANDLOADER_RECORD=1 pnpm exec playwright test --project=screens tests/e2e/brand-loader-record-screens.spec.ts
 * At 390 (phone) and 1440 (desktop):
 *   button-<size>.png     a real Save button mid-submit
 *   cta-<size>.png        the landing CTA, pressed, while the next page loads
 *   sign-in-<size>.png    the header Sign in, pressed, as a signed-out viewer
 *   toast-<size>.png      a loading toast
 *   page-load-<size>.png  a page navigation mid-load (the page placeholder, in place)
 *   loaders-<size>.png    the gallery's loader section (14/16/20px, on navy/coral/ink, the section size)
 *   video-<size>.webm     button → toast → page load → CTA press → header Sign in (signed out), one clip
 *   closeup.webm          the loader at 6x, for the GIF
 *   nav-<fast|slow3g>-<size>.webm  the debounce on a fast and a Slow 3G network (see the end of this file)
 * scripts outside the test (ffmpeg) turn the webm into mp4/gif; sheet.png is built by the last test.
 */
test.skip(!process.env.BRANDLOADER_RECORD, 'set BRANDLOADER_RECORD=1');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/brand-loader';
type Size = { name: 'phone' | 'desktop'; width: number; height: number; mobile: boolean };
const SIZES: Size[] = [
  { name: 'phone', width: 390, height: 844, mobile: true },
  { name: 'desktop', width: 1440, height: 900, mobile: false },
];

async function context(browser: Browser, size: Size, video?: string) {
  return browser.newContext({
    viewport: { width: size.width, height: size.height },
    isMobile: size.mobile,
    hasTouch: size.mobile,
    deviceScaleFactor: size.mobile ? 2 : 1,
    reducedMotion: 'no-preference',
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
    ...(video ? { recordVideo: { dir: video, size: { width: size.width, height: size.height } } } : {}),
  });
}

async function settle(page: Page, ms = 600) {
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(ms);
}

/**
 * Stop the next full-page hop right after the press (a window listener runs after React's own), so a still shows the
 * pressed control exactly as it looks while the browser is leaving. (A screenshot waits for an in-flight navigation.)
 */
async function stopNextHop(page: Page) {
  await page.evaluate(() => window.addEventListener('click', e => e.preventDefault(), { once: true }));
}

/** Hold navigations to `pattern` (a full-page hop) so the pressed state stays on screen in a recording. */
async function hold(page: Page, pattern: RegExp, ms: number) {
  await page.route(pattern, async route => {
    await new Promise(r => setTimeout(r, ms));
    await route.continue().catch(() => undefined);
  });
}

async function saveButton(page: Page, shot?: string) {
  await page.goto('/passengers');
  await settle(page);
  await page.getByTestId('create-passenger').first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Full Name').fill('LOADER SHOT PERSON');
  await dialog.getByLabel('Passport Number').fill('L1234567');
  await dialog.getByRole('radio', { name: 'Female', exact: true }).click();
  const now = new Date();
  await pickDay(
    page,
    dialog.getByRole('button', { name: /Passport Expiry Date|Passport expiry date/ }),
    `15-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear() + 5}`,
  );
  await slowZinc(3000, '/api/v1/Passenger|/api/v1.0/Passenger');
  await dialog.getByTestId('submit-passenger').click();
  await dialog.getByTestId('submit-passenger').scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  if (shot) await page.screenshot({ path: shot });
  await expect(dialog).toBeHidden({ timeout: 10_000 });
  await slowZinc(0);
  const card = page.getByTestId('passenger-card').filter({ hasText: 'LOADER SHOT PERSON' });
  await card.getByTestId('delete-passenger').click();
  await page.getByRole('dialog').getByRole('textbox').fill('LOADER SHOT PERSON');
  await page.getByRole('dialog').getByTestId('confirm-delete-passenger').click();
  await expect(card).toHaveCount(0);
}

async function toast(page: Page, shot?: string) {
  await page.goto('/ui-gallery');
  await settle(page);
  await page.getByTestId('g-toast-loading').scrollIntoViewIfNeeded();
  await page.getByTestId('g-toast-loading').click();
  await page.waitForTimeout(1200);
  if (shot) await page.screenshot({ path: shot });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Hide it' }).click();
}

async function pageLoad(page: Page, shot?: string) {
  await page.goto('/bookings'); // compile the target first, so the shot shows the real loader, not a dev compile
  await settle(page);
  await page.goto('/schedules');
  await settle(page);
  await slowZinc(3000);
  await page.locator('a[href^="/bookings?"]:visible, a[href="/bookings"]:visible').first().click();
  await page.waitForTimeout(1100);
  if (shot) await page.screenshot({ path: shot });
  await page.waitForTimeout(2400);
  await slowZinc(0);
}

async function cta(page: Page, shot?: string) {
  await page.goto('/');
  await settle(page);
  const link = page.locator('section[aria-labelledby=cta-title] a');
  await link.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.waitForTimeout(500);
  if (shot) await stopNextHop(page);
  else await hold(page, /\/(schedules|sign-in\?)/, 4000);
  await link.click({ noWaitAfter: true }).catch(() => undefined);
  await page.waitForTimeout(900);
  if (shot) await page.screenshot({ path: shot });
  await page.waitForTimeout(1600);
}

/** The real header Sign in, as a signed-out viewer (mock zinc answers 401 for "mock-anon*" ids). */
async function signIn(page: Page, shot?: string) {
  await page.goto('/terms');
  await page
    .context()
    .addCookies([{ name: 'ss-mock-user', value: 'mock-anon-screens', url: new URL(page.url()).origin }]);
  await page.reload();
  await settle(page);
  const link = page.getByTestId('header-sign-in');
  await link.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  if (shot) await stopNextHop(page);
  else await hold(page, /\/sign-in($|\?)/, 4000);
  await link.click({ noWaitAfter: true }).catch(() => undefined);
  await page.waitForTimeout(900);
  if (shot) await page.screenshot({ path: shot });
}

for (const size of SIZES) {
  test(`stills at ${size.width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    await mkdir(DIR, { recursive: true });
    const run = async (fn: (p: Page, shot?: string) => Promise<void>, name: string) => {
      const ctx = await context(browser, size);
      const page = await ctx.newPage();
      await fn(page, `${DIR}/${name}-${size.name}.png`);
      await ctx.close();
    };
    await run(saveButton, 'button');
    await run(toast, 'toast');
    await run(pageLoad, 'page-load');
    await run(cta, 'cta');
    await run(signIn, 'sign-in');
    const ctx = await context(browser, size);
    const page = await ctx.newPage();
    await page.goto('/ui-gallery');
    await settle(page);
    await page.getByTestId('g-loaders').screenshot({ path: `${DIR}/loaders-${size.name}.png` });
    await ctx.close();
  });

  test(`video at ${size.width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const tmp = `${DIR}/tmp-${size.name}`;
    const ctx = await context(browser, size, tmp);
    const page = await ctx.newPage();
    await page.goto('/passengers');
    await settle(page);
    await saveButton(page);
    await toast(page);
    await pageLoad(page);
    await cta(page);
    await signIn(page);
    await page.waitForTimeout(1600);
    const video = page.video();
    await ctx.close();
    if (video) await rename(await video.path(), `${DIR}/video-${size.name}.webm`);
    await rm(tmp, { recursive: true, force: true });
  });
}

test('close-up of the loader (for the GIF)', async ({ browser }) => {
  test.setTimeout(120_000);
  const tmp = `${DIR}/tmp-closeup`;
  const ctx = await browser.newContext({
    viewport: { width: 640, height: 220 },
    reducedMotion: 'no-preference',
    recordVideo: { dir: tmp, size: { width: 640, height: 220 } },
  });
  const page = await ctx.newPage();
  await page.goto('/ui-gallery');
  await settle(page);
  // the real component and CSS, scaled up: inline 96px on cream, navy and coral, and the section size
  await page.evaluate(() => {
    const src = document.querySelector('[data-testid=g-loader-sizes] svg')!;
    const block = document.querySelector('[data-testid=g-loaders] [data-brand-loader=section]')!;
    const stage = document.createElement('div');
    stage.style.cssText =
      'position:fixed;inset:0;z-index:9999;display:flex;gap:28px;align-items:center;justify-content:center;background:var(--background)';
    const tile = (bg: string, fg: string, el: Element, extra = '') => {
      const t = document.createElement('div');
      t.style.cssText = `width:120px;height:120px;border-radius:24px;display:flex;align-items:center;justify-content:center;background:${bg};color:${fg};border:2px solid var(--ink);${extra}`;
      const c = el.cloneNode(true) as SVGElement;
      c.setAttribute('class', `${c.getAttribute('class') ?? ''}`.replace(/size-\S+/g, ''));
      c.style.width = '96px';
      c.style.height = '96px';
      t.append(c);
      stage.append(t);
      return t;
    };
    tile('var(--card)', 'var(--ink)', src);
    tile('var(--primary)', 'var(--primary-foreground)', src);
    tile('var(--catch)', 'var(--catch-foreground)', src).classList.add('bg-catch');
    tile('var(--card)', 'var(--ink)', block);
    document.body.append(stage);
  });
  await page.waitForTimeout(4500);
  const video = page.video();
  await ctx.close();
  if (video) await rename(await video.path(), `${DIR}/closeup.webm`);
  await rm(tmp, { recursive: true, force: true });
});

test('one-page sheet', async ({ browser }) => {
  test.setTimeout(120_000);
  const img = async (name: string) =>
    `data:image/png;base64,${(await readFile(`${DIR}/${name}.png`)).toString('base64')}`;
  const rows: [string, string][] = [
    ['button', 'Save, mid-submit'],
    ['sign-in', 'Header Sign in, pressed (signed out)'],
    ['cta', 'Landing CTA, pressed'],
    ['toast', 'Loading toast'],
    ['page-load', 'Page load'],
  ];
  const cells = [];
  for (const [name, label] of rows) {
    cells.push(`<figure><figcaption>${label} · 390</figcaption><img class="phone" src="${await img(`${name}-phone`)}"></figure>
<figure class="wide"><figcaption>${label} · 1440</figcaption><img src="${await img(`${name}-desktop`)}"></figure>`);
  }
  const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:32px;background:#fbf5ec;color:#0b1a3a;font:15px/1.4 system-ui,sans-serif}
h1{margin:0 0 4px;font-size:28px} p{margin:0 0 20px;color:#4f5a72}
.grid{display:grid;grid-template-columns:240px 1fr;gap:18px 24px;align-items:start}
figure{margin:0} figcaption{font-weight:700;margin-bottom:6px}
img{width:100%;border:2px solid #0b1a3a;border-radius:12px;display:block}
.top{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:24px}
</style><h1>SnatcherSeal loader</h1>
<p>The seal's coral ball bobbing on a rolling sea wave. Nothing spins, and the pointer never changes. Each still catches one moment of the motion; the MP4/GIF show it moving.</p>
<div class="top"><figure><figcaption>Loaders · 390</figcaption><img src="${await img('loaders-phone')}"></figure>
<figure><figcaption>Loaders · 1440</figcaption><img src="${await img('loaders-desktop')}"></figure></div>
<div class="grid">${cells.join('\n')}</div>`;
  await writeFile(`${DIR}/sheet.html`, html);
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: `${DIR}/sheet.png`, fullPage: true });
  await ctx.close();
  await rm(`${DIR}/sheet.html`);
});

/**
 * The debounce, recorded at the network a real phone gets: "fast" (no throttling) and Chrome's "Slow 3G" preset
 * (400ms latency, ~400 kbit/s), applied after the app has loaded so the clip shows navigations, not the first visit.
 * Same steps in both: open Trips, then back to Book.
 *   nav-fast-<size>.webm / nav-slow3g-<size>.webm
 */
for (const net of ['fast', 'slow3g'] as const) {
  for (const size of SIZES) {
    test(`network ${net} at ${size.width}`, async ({ browser }) => {
      test.setTimeout(240_000);
      // warm the routes first (next dev compiles a route on its first visit; a user never sees that)
      const warmCtx = await context(browser, size);
      const warm = await warmCtx.newPage();
      for (const p of ['/schedules', '/bookings', '/ui-gallery']) {
        await warm.goto(p);
        await settle(warm, 200);
      }
      await warmCtx.close();

      const tmp = `${DIR}/tmp-${net}-${size.name}`;
      const ctx = await context(browser, size, tmp);
      const page = await ctx.newPage();
      await page.goto('/schedules');
      await settle(page, 800);
      if (net === 'slow3g') {
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 400,
          downloadThroughput: (400 * 1024) / 8,
          uploadThroughput: (400 * 1024) / 8,
        });
      }
      await page.locator('a[href^="/bookings?"]:visible, a[href="/bookings"]:visible').first().click();
      await expect(page.getByRole('heading', { level: 1, name: 'Bookings' })).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1200);
      await page.locator('a[href="/schedules"]:visible').first().click();
      await page.waitForURL(/\/schedules/, { timeout: 60_000 });
      await page.waitForTimeout(1500);
      const video = page.video();
      await ctx.close();
      if (video) await rename(await video.path(), `${DIR}/nav-${net}-${size.name}.webm`);
      await rm(tmp, { recursive: true, force: true });
    });
  }
}
