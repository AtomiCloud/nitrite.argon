import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { ADMIN_RUN, pickDay, sgtDate } from './helpers';

/** /partners/invoices is owner-only (requireOwner), not just admin. */
const ROLES = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
const OWNER_RUN = ROLES.includes('admin') && ROLES.includes('owner');
import { slowZinc } from './loading-helpers';

/**
 * Loading feedback: every click answers at once (pressed link + top bar); a slow route REPLACES the page in place with
 * its skeleton and the seal (no card, no scrim; header and nav stay) only once the wait has lasted ~300ms, and then
 * keeps it at least ~400ms; a fast route shows no loader at all; nothing shifts; reduced motion keeps a still seal; a
 * submit can't be fired twice.
 * Zinc is held with the mock's /__mock/delay hook so the in-flight state can be inspected.
 */
test.describe.configure({ mode: 'serial' });

test.afterEach(async () => {
  await slowZinc(0);
});

// the loaders and buttons are the same in the admin run (same shell, same code), so only the customer job runs them:
// the admin job is near its time limit. The admin-only checks (invoice Reload) run only in the admin job.
test.beforeEach(({}, info) => {
  const adminOnly = info.title.startsWith('invoice');
  test.skip(ADMIN_RUN && !adminOnly, 'covered by the customer run; the admin job only runs the admin-only checks');
});

const trips = (page: Page) => page.locator('a[href="/bookings"]:visible, a[href^="/bookings?"]:visible').first();

async function warm(page: Page) {
  await page.goto('/schedules');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(500); // hydrate, so the document click listener is there
}

/** One painted frame during a navigation, sampled from the click on. */
interface Frame {
  t: number;
  barWidth: number;
  barOpacity: number;
  ticketOpacity: number;
  /** the placeholder is in the DOM (painted or not) */
  ticketPresent: boolean;
  ticketY: number | null;
  /** nothing painted in <main>: no skeleton, no text, or everything transparent */
  empty: boolean;
  announced: string;
}

/** From the next click on, record every animation frame (what is really painted) for `ms`; read it with frames(). */
async function probe(page: Page, ms = 9000) {
  await page.evaluate(duration => {
    const w = window as unknown as { __frames: Frame[]; __cls: number };
    w.__frames = [];
    w.__cls = 0;
    new PerformanceObserver(list => {
      for (const e of list.getEntries() as unknown as { value: number }[]) w.__cls += e.value; // every shift counts
    }).observe({ type: 'layout-shift', buffered: false });
    const opacityOf = (el: Element | null, stop: Element): number => {
      let o = 1;
      for (let n = el; n && n !== stop.parentElement; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    };
    document.addEventListener(
      'click',
      () => {
        const t0 = performance.now();
        const tick = () => {
          const t = performance.now() - t0;
          const bar = document.querySelector('.nav-progress-bar');
          const barBox = bar?.getBoundingClientRect();
          const ticket = document.querySelector('[data-testid="loading-seal-ticket"]');
          const ticketBox = ticket?.getBoundingClientRect();
          const main = document.querySelector('main')!;
          const visibleIn = (el: Element | null) =>
            el && getComputedStyle(el).visibility !== 'hidden' ? opacityOf(el, main) : 0;
          const painted =
            [...main.querySelectorAll('[data-slot=skeleton], h1, h2, p, img, svg')].some(
              el => el.getBoundingClientRect().height > 4 && opacityOf(el, main) > 0.05,
            ) || main.getBoundingClientRect().height < 1;
          const status = [...document.querySelectorAll('[role=status]')].map(e => e.textContent).join('|');
          w.__frames.push({
            t,
            barWidth: barBox?.width ?? 0,
            barOpacity: Number(getComputedStyle(document.querySelector('.nav-progress')!).opacity),
            // the whole placeholder fades (its root is the seal's parent): measure up to <main>
            ticketOpacity: visibleIn(ticket),
            ticketPresent: !!ticket,
            ticketY: ticketBox ? Math.round(ticketBox.y) : null,
            empty: !painted,
            announced: status,
          });
          if (t < duration) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { capture: true, once: true },
    );
  }, ms);
}
const frames = (page: Page) => page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);

/** The route placeholder: the page skeleton that holds the seal (it fades in as a whole). */
const placeholder = (page: Page) => page.getByTestId('loading-seal').locator('xpath=..');

async function bookingsLanded(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Bookings' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('nav-progress')).toHaveAttribute('data-phase', 'idle', { timeout: 5000 });
}

test.describe('route loading', () => {
  test('a link press answers at once, then the seal and skeleton show on a slow route and go away when it lands', async ({
    page,
  }) => {
    // arrange
    await warm(page);
    await slowZinc(2500);
    const progress = page.getByTestId('nav-progress');
    await expect(progress).toHaveAttribute('data-phase', 'idle');

    // act
    await trips(page).click();

    // assert: instant feedback
    await expect(progress).toHaveAttribute('data-phase', 'running', { timeout: 300 });
    await expect(page.locator('a[data-nav-pending]')).toHaveCount(1);
    // assert: the branded loader (the ticket is aria-hidden; the status line carries the words)
    const ticket = page.getByTestId('loading-seal-ticket');
    await expect(ticket).toBeVisible();
    await expect(ticket).toContainText(/loading/i);
    await expect(ticket.locator('[data-mood="loading"]')).toHaveCount(1);
    await expect(page.getByTestId('loading-seal').getByRole('status')).toContainText(/loading/i);
    // in place, part of the page: not fixed over it, no card edge, no shadow; the header stays on screen
    await expect(page.getByTestId('loading-seal')).toHaveCSS('position', 'absolute');
    await expect(ticket).toHaveCSS('border-top-width', '0px');
    await expect(ticket).toHaveCSS('box-shadow', 'none');
    await expect(page.locator('header').first()).toBeVisible();
    await expect(page.locator('main [data-slot=skeleton]').first()).toBeVisible();

    // assert: it ends cleanly
    await bookingsLanded(page);
    await expect(page.getByTestId('loading-seal')).toHaveCount(0);
    await expect(page.locator('a[data-nav-pending]')).toHaveCount(0);
  });

  test('painted feedback within ~100ms with motion on, the placeholder only after ~300ms, no blank after it, one announcement', async ({
    browser,
  }, info) => {
    // arrange: normal motion (the suite default is reduced)
    const context = await browser.newContext({
      ...info.project.use,
      reducedMotion: 'no-preference',
      baseURL: info.project.use.baseURL,
    });
    const page = await context.newPage();
    await warm(page);
    await slowZinc(2500);
    await probe(page);

    // act
    await trips(page).click();
    await bookingsLanded(page);
    await page.waitForTimeout(1200);
    const f = await frames(page);
    await context.close();

    // assert: the bar is painted within ~100ms of the press
    const bar = f.find(x => x.barWidth > 2 && x.barOpacity > 0.5);
    expect(bar, 'bar painted').toBeDefined();
    expect(bar!.t).toBeLessThan(150);
    // assert: the placeholder is not there at first (a fast navigation never shows one), then fades in after ~300ms
    const seal = f.find(x => x.ticketOpacity > 0.05);
    expect(seal, 'seal painted').toBeDefined();
    expect(seal!.t).toBeGreaterThanOrEqual(290);
    // assert: once it is painted, the main area is never blank again (placeholder -> content hand-off included)
    expect(f.filter(x => x.empty && x.t > seal!.t + 200).map(x => Math.round(x.t))).toEqual([]);
    // assert: the ticket does not move (same y in every frame it is visible), whatever the page entrance does
    expect(new Set(f.filter(x => x.ticketOpacity > 0.05 && x.ticketY !== null).map(x => x.ticketY)).size).toBe(1);
    // assert: one announcement for the whole slow navigation: one status line, its words in the DOM from the loader's
    // first frame (so it also works before hydration), never changing text
    const spoken = f.map(x => x.announced).filter(x => /loading/i.test(x));
    expect(spoken.length).toBeGreaterThan(0);
    expect(new Set(spoken).size).toBe(1);
    // assert: the bar kept running until the content landed (it did not stop at the URL change + skeleton)
    const lastRunning = [...f].reverse().find(x => x.barWidth > 2 && x.barOpacity > 0.5)!;
    const landedAt = f.find(x => x.ticketOpacity === 0 && x.t > seal!.t)?.t ?? 0;
    expect(lastRunning.t).toBeGreaterThanOrEqual(landedAt - 50);
  });

  test('the ticket sits in the same place with motion on and off', async ({ browser }, info) => {
    const ys: number[] = [];
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      // arrange
      const context = await browser.newContext({
        ...info.project.use,
        reducedMotion,
        baseURL: info.project.use.baseURL,
      });
      const page = await context.newPage();
      await warm(page);
      await slowZinc(2500);

      // act
      await trips(page).click();
      const ticket = page.getByTestId('loading-seal-ticket');
      await expect(placeholder(page)).toHaveCSS('opacity', '1', { timeout: 3000 });
      ys.push(Math.round((await ticket.boundingBox())!.y));
      await context.close();
      await slowZinc(0);
    }

    // assert
    expect(ys[0]).toBe(ys[1]);
  });

  test('a placeholder stays invisible for its first ~300ms, so a route that lands within it shows no loader', async ({
    page,
  }) => {
    // arrange: a slow route, so the placeholder certainly mounts (how long a "fast" route takes depends on the machine;
    // the rule that makes it loader-free is this one)
    await warm(page);
    await slowZinc(1500);
    await probe(page, 3000);

    // act
    await trips(page).click();
    await bookingsLanded(page);
    const f = await frames(page);

    // assert: from the frame it is in the page to the frame it is first painted: at least the delay
    const mounted = f.find(x => x.ticketPresent);
    const painted = f.find(x => x.ticketOpacity > 0.05);
    expect(mounted, 'placeholder mounted').toBeDefined();
    expect(painted, 'placeholder painted').toBeDefined();
    expect(painted!.t - mounted!.t).toBeGreaterThanOrEqual(280);
  });

  test('once shown, the placeholder stays at least ~400ms even when the page arrives right after', async ({ page }) => {
    // arrange: the new page's server response lands ~650ms after the press, so the placeholder (shown at ~300ms after
    // it mounts) would be on screen only briefly without the minimum
    await warm(page);
    await page.route(/\/bookings.*_rsc=/, async route => {
      await new Promise(r => setTimeout(r, 650));
      await route.continue();
    });
    await probe(page, 4000);

    // act
    await trips(page).click();
    await bookingsLanded(page);
    await page.waitForTimeout(600);
    const f = await frames(page);

    // assert: one continuous stretch on screen, at least the minimum long
    const on = f.filter(x => x.ticketOpacity > 0.5);
    expect(on.length, 'placeholder painted').toBeGreaterThan(0);
    const first = on[0]!.t;
    const last = on[on.length - 1]!.t;
    expect(last - first).toBeGreaterThanOrEqual(360);
    expect(f.filter(x => x.t > first && x.t < last && x.ticketOpacity < 0.5)).toEqual([]);
    // and it is gone afterwards: the page is shown, nothing held
    await expect(page.locator('html')).not.toHaveAttribute('data-route-hold');
    await expect(page.getByTestId('loading-seal')).toHaveCount(0);
  });

  test('no layout shift while a slow route loads and lands (every shift counted)', async ({ page }) => {
    // arrange
    await warm(page);
    await slowZinc(1200);
    await probe(page);

    // act
    await trips(page).click();
    await bookingsLanded(page);
    await page.waitForTimeout(400);

    // assert: the design target of the doctrine
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls).toBeLessThanOrEqual(0.1);
  });

  test('reduced motion: the seal is a still pose (nothing loops) but still shows', async ({ page }) => {
    // arrange: playwright.config runs every test with reducedMotion: 'reduce'
    await warm(page);
    await slowZinc(2500);

    // act
    await trips(page).click();
    await expect(placeholder(page)).toHaveCSS('opacity', '1', { timeout: 3000 });

    // assert
    const looping = await page.evaluate(
      () => document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations === Infinity).length,
    );
    expect(looping).toBe(0);
  });

  test('a route that had no skeleton of its own still shows the seal (profile)', async ({ page }) => {
    // arrange
    await warm(page);
    await slowZinc(2500);

    // act: a client-side navigation (a hard load waits on the layout's viewer call)
    await page.evaluate(() =>
      (window as unknown as { next: { router: { push(href: string): void } } }).next.router.push('/profile'),
    );

    // assert
    await expect(page.getByTestId('loading-seal-ticket')).toBeVisible({ timeout: 5000 });
  });

  test('a slow saved-card request paints the seal (one loader), then the card page', async ({ page }) => {
    // arrange: cards on in the default mock; only the card request is slow
    await warm(page);
    await slowZinc(2500, '/api/v1/Card|/api/v1.0/Card');

    // act
    await page.evaluate(() =>
      (window as unknown as { next: { router: { push(href: string): void } } }).next.router.push('/payment-methods'),
    );

    // assert: exactly one live loader while it waits, then the page
    await expect(page.getByTestId('loading-seal-ticket')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-loading-boundary]')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-loading-boundary]')).toHaveCount(0);
  });
});

test.describe('hard load: the seal needs no hydration', () => {
  // a streamed Suspense fallback may never hydrate before the content arrives: the debounce is pure CSS, so with every
  // script blocked the seal must still appear (after ~300ms) and stay until the server response replaces it
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    for (const url of ['/payment-methods', '/card/updated?t=mock-email-token']) {
      test(`${url.split('?')[0]} (motion: ${reducedMotion}) shows the seal with no JavaScript running`, async ({
        browser,
      }, info) => {
        // arrange: scripts blocked; only the card request is slow
        const context = await browser.newContext({
          ...info.project.use,
          reducedMotion,
          baseURL: info.project.use.baseURL,
        });
        await context.route('**/_next/static/**/*.js', route => route.abort());
        const page = await context.newPage();
        await slowZinc(3500, '/api/v1/Card|/api/v1.0/Card');

        // act
        await page.goto(url, { waitUntil: 'commit' });

        // assert: the words are in the DOM, the placeholder is painted soon after the ~300ms delay, the page has not landed
        const loader = page.getByTestId('loading-seal');
        await expect(loader.getByRole('status')).toHaveText(/loading/i, { timeout: 2000 });
        await expect(placeholder(page)).toHaveCSS('opacity', '1', { timeout: 1500 });
        await expect(loader.locator('[data-mood="loading"]')).toHaveCount(1);
        await expect(loader).toHaveCount(1);
        await context.close();
      });
    }
  }
});

test.describe('hard load: checkout success', () => {
  test('the full-page seal shows with no JavaScript running while the booking loads', async ({ browser }, info) => {
    // arrange: scripts blocked; only the booking request is slow
    const context = await browser.newContext({ ...info.project.use, baseURL: info.project.use.baseURL });
    await context.route('**/_next/static/**/*.js', route => route.abort());
    const page = await context.newPage();
    await slowZinc(3500, '/api/v1/Booking|/api/v1.0/Booking');

    // act
    await page.goto(
      `/bookings/purchase/success?method=card&date=${sgtDate(3)}&time=09:30:00&direction=WToJ&booking=b-0001`,
      {
        waitUntil: 'commit',
      },
    );

    // assert
    const loader = page.getByTestId('seal-loader');
    await expect(loader.getByRole('status')).toHaveText(/\w+/, { timeout: 2000 });
    await expect(loader.locator('.loading-seal-delayed')).toHaveCSS('opacity', '1', { timeout: 1500 });
    await expect(loader.locator('[data-mood="loading"]')).toHaveCount(1);
    await context.close();
  });
});

test.describe('async buttons', () => {
  test('a submit goes busy at once, shows its loader once the wait lasts, keeps its width and cannot fire twice', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'desktop', 'creates a passenger in the mock: desktop project only');
    // arrange
    await page.goto('/passengers');
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(500); // hydrate, so the click opens the dialog
    await page.getByTestId('create-passenger').first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Full Name').fill('LOADFB PERSON');
    await dialog.getByLabel('Passport Number').fill('Q1122334');
    await dialog.getByRole('radio', { name: 'Female', exact: true }).click();
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    await pickDay(
      page,
      dialog.getByRole('button', { name: /Passport Expiry Date|Passport expiry date/ }),
      `15-${month}-${now.getFullYear() + 5}`,
    );
    const save = dialog.getByTestId('submit-passenger');
    const idleWidth = (await save.boundingBox())!.width;
    const posts: string[] = [];
    page.on('request', r => {
      if (r.method() === 'POST' && /Passenger/i.test(r.url())) posts.push(r.url());
    });
    await slowZinc(1500, '/api/v1/Passenger|/api/v1.0/Passenger');

    // act: a nervous double click
    await save.dblclick();

    // assert: busy straight away, spinner left of the label, same width, disabled
    await expect(save).toHaveAttribute('aria-busy', 'true', { timeout: 300 });
    await expect(save).toBeDisabled();
    await expect(save.locator('[data-slot=button-spinner]')).toBeVisible();
    expect(Math.abs((await save.boundingBox())!.width - idleWidth)).toBeLessThan(1);
    const spinnerBox = (await save.locator('[data-slot=button-spinner]').boundingBox())!;
    const labelBox = (await save.locator('[data-slot=button-busy]').boundingBox())!;
    expect(spinnerBox.x).toBeLessThanOrEqual(labelBox.x + 1); // leftmost thing in the busy layer

    // assert: exactly one request went out, and the dialog closes when it lands
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    expect(posts).toHaveLength(1);

    // cleanup: the mock is shared by the other specs
    await slowZinc(0);
    const card = page.getByTestId('passenger-card').filter({ hasText: 'LOADFB PERSON' });
    await expect(card).toHaveCount(1);
    await card.getByTestId('delete-passenger').click();
    await page.getByRole('dialog').getByRole('textbox').fill('LOADFB PERSON');
    await page.getByRole('dialog').getByTestId('confirm-delete-passenger').click();
    await expect(card).toHaveCount(0);
  });
});

test.describe('filters and reloads', () => {
  test('a server-backed filter dims its results at once, then a delayed pill, then lands', async ({ page }) => {
    // arrange: the transactions list filters on the server
    await page.goto('/transactions?userId=mock-user-0001');
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(500);
    const results = page.getByTestId('pending-results');
    await expect(results).not.toHaveAttribute('data-pending', 'true');
    await slowZinc(2000);

    // act
    await page.locator('#filter-search').fill('deposit');

    // assert: pending (dim + aria-busy) as soon as the debounced change starts, a pill after the delay, one status
    await expect(results).toHaveAttribute('data-pending', 'true', { timeout: 2000 });
    await expect(results).toHaveAttribute('aria-busy', 'true');
    await expect(results).toContainText(/loading/i);
    await expect(results.getByRole('status')).toHaveCount(0); // the live status sits OUTSIDE the busy region
    await expect(results).not.toHaveAttribute('data-pending', 'true', { timeout: 15_000 });
  });

  test('invoice Reload stays busy until all its requests settle and a second press starts nothing', async ({
    page,
  }, info) => {
    test.skip(!OWNER_RUN, 'owner-only page: needs AUTH_MOCK_ROLES=admin,owner');
    test.skip(info.project.name !== 'desktop', 'one viewport is enough for the request counts');
    // arrange
    await page.goto('/partners/invoices');
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(500);
    const reload = page.getByRole('button', { name: /reload/i }).first();
    const requests: string[] = [];
    page.on('request', r => {
      if (/\/Invoice/.test(r.url())) requests.push(r.url());
    });
    await slowZinc(2000, '/api/v1.0/Invoice');

    // act
    await reload.click();
    await expect(reload).toHaveAttribute('aria-busy', 'true', { timeout: 300 });
    await page.waitForTimeout(500);
    const afterFirst = requests.length;
    await reload.click({ force: true }).catch(() => undefined);
    await page.waitForTimeout(300);

    // assert: busy the whole time, no extra requests from the second press, idle once everything settled
    await expect(reload).toHaveAttribute('aria-busy', 'true');
    expect(requests.length).toBe(afterFirst);
    await expect(reload).not.toHaveAttribute('aria-busy', 'true', { timeout: 15_000 });
  });
});
