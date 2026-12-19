#!/usr/bin/env node
/**
 * Slow-network page-load measurement (and the CI performance budget gate).
 *
 * Loads each page in Chromium with DevTools network throttling (Slow 4G / Slow 3G presets) and a 4x CPU slowdown,
 * on a phone (390x844) and a desktop (1440x900), cold (fresh cache) and warm (the same page again, same cache).
 * Records LCP, FCP, CLS, TBT and a TTI proxy, transfer bytes, JS bytes, request count and "time to usable": when the
 * page's main control is on screen AND hydrated (React has attached to it, so a tap does something).
 *
 *   node scripts/perf/measure.mjs --base http://localhost:3200 [--pages landing,schedules] [--networks slow4g]
 *     [--viewports phone] [--caches cold] [--runs 3] [--out reports/perf/results.json]
 *     [--budgets scripts/perf/budgets.json [--budgeted]] [--public-only]
 *
 * With --budgets the run fails (exit 1) when a case's median breaks its budget; --budgeted measures exactly the
 * cases the budgets file names (the CI gate, scripts/ci/perf.sh). PW_CHROMIUM_PATH picks a local Chrome.
 * ZINC_PORT (9202) names the mock zinc a page needs put in a state first (`mock` below).
 * PERF_DETAIL=1 adds every request (start/end/bytes) to the JSON, for waterfalls.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';

/** Chrome DevTools presets (the same numbers as DevTools / Lighthouse "applied" throttling). */
export const NETWORKS = {
  // DevTools "Slow 4G" (was "Fast 3G"): 562.5 ms RTT, 1.44 Mbps down, 675 kbps up
  slow4g: {
    latency: 562.5,
    downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8,
    uploadThroughput: (750 * 1024 * 0.9) / 8,
  },
  // DevTools "Slow 3G": 2 s RTT, 400 kbps down and up
  slow3g: { latency: 2000, downloadThroughput: (500 * 1024 * 0.8) / 8, uploadThroughput: (500 * 1024 * 0.8) / 8 },
};
const CPU_SLOWDOWN = 4;

export const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
};

/**
 * A Singapore day n days ahead, in the dd-MM-yyyy form the app's URLs use. "Now" is read once per run, so a page's
 * path and the mock state it needs always name the same day, also in a run that crosses Singapore midnight.
 */
const NOW = Date.now();
const day = n => {
  const [y, m, d] = new Date(NOW + 8 * 3600e3 + n * 86400e3).toISOString().slice(0, 10).split('-');
  return `${d}-${m}-${y}`;
};

/**
 * path: what to open. ready: a control only the page's HEALTHY state renders (an error or 404 screen never matches);
 * on screen, enabled, not covered and hydrated = "usable". healthy: an extra marker that must be on the page. expect: the pathname the load must end on (no bounce to sign-in, Book or a 404).
 * anon: measured as a signed-out visitor (--public-base); the others need the mock viewer (AUTH_MOCK=1 on a
 * PERF_BUILD bundle). public: also measurable on staging without an account.
 * mock: a POST that puts the mock zinc in the state the page needs. It is sent once, before anything is measured;
 * an empty body goes to the same path when the run ends, so a mock that stays up is back to normal.
 */
export const PAGES = {
  landing: {
    path: '/',
    expect: /^\/$/,
    ready: '[data-testid="hero-search"] button, [data-testid="hero-search"] a',
    anon: true,
    public: true,
  },
  faq: { path: '/#faq', expect: /^\/$/, ready: '#faq details > summary', anon: true, public: true },
  'sign-in': {
    path: '/sign-in?returnTo=%2Fschedules',
    expect: /^\/schedules$/,
    ready: '[data-testid="date-picker-trigger"]',
  },
  // A day that has departures (three ahead, like checkout). A bare /schedules is today, and after today's last
  // departure it is the empty state (its own case, schedules-empty below), not the page these budgets were measured
  // on, so a load that shows no departure does not count.
  schedules: {
    path: () => `/schedules?date=${day(3)}&direction=WToJ`,
    expect: /^\/schedules$/,
    ready: '[data-testid="date-picker-trigger"]',
    healthy: '[data-testid="slot"]',
  },
  // The same page on a day that sells nothing (the mock zinc excludes every departure that day). Late every day the
  // bare page is this state, and on a phone its mascot is the largest paint, so it has a budget of its own.
  'schedules-empty': {
    path: () => `/schedules?date=${day(2)}&direction=WToJ`,
    expect: /^\/schedules$/,
    ready: '[data-testid="date-picker-trigger"]',
    healthy: '[data-mood="sleepy"] img',
    mock: { post: '/__mock/schedule/empty', body: () => ({ date: day(2) }) },
  },
  trips: {
    path: '/bookings',
    expect: /^\/bookings$/,
    ready: '[data-testid="booking-card"] a, [data-testid="booking-card"] button',
  },
  booking: {
    path: '/bookings/b0000000-0000-4000-8000-000000000001',
    expect: /^\/bookings\/b0000000-0000-4000-8000-000000000001$/,
    healthy: '[data-testid="booking-summary"]',
    ready: '[data-testid="prioritize-booking"], [data-testid="cancel-booking"]',
  },
  checkout: {
    path: () => `/bookings/purchase?date=${day(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`,
    expect: /^\/bookings\/purchase$/,
    ready: '[data-testid="price-summary-trigger"], [data-testid="review"]',
  },
  // a customer's own wallet (the /wallets list is staff-only)
  wallet: { path: '/wallets/w-0001', expect: /^\/wallets\/w-0001$/, ready: 'main a[href="/wallets/deposit"]' },
  account: { path: '/profile', expect: /^\/profile$/, ready: '[data-testid="marketing-consent-switch"]' },
};

/** Runs in the page before any script: collects paint, LCP, CLS and long tasks, and the "usable" moment. */
function collector(readySelector) {
  const p = { lcp: 0, fcp: 0, cls: 0, longTasks: [], usable: 0, lcpEl: '', shifts: [] };
  window.__perf = p;
  const po = (type, fn) => {
    try {
      new PerformanceObserver(l => l.getEntries().forEach(fn)).observe({ type, buffered: true });
    } catch {
      /* unsupported entry type */
    }
  };
  po('paint', e => {
    if (e.name === 'first-contentful-paint') p.fcp = e.startTime;
  });
  po('largest-contentful-paint', e => {
    p.lcp = e.renderTime || e.loadTime || e.startTime;
    const el = e.element;
    p.lcpEl = el
      ? `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${e.url ? ' ' + e.url.split('?')[0].slice(-60) : ''}`
      : '';
  });
  const describe = n =>
    n && n.nodeType === 1
      ? `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${n.dataset?.testid ? '[' + n.dataset.testid + ']' : ''}.${String(n.className).split(' ').slice(0, 2).join('.')}`
      : '';
  po('layout-shift', e => {
    if (e.hadRecentInput) return;
    p.cls += e.value;
    // what moved, for the biggest shifts (CLS attribution)
    const what = (e.sources ?? [])
      .map(x => describe(x.node))
      .slice(0, 2)
      .join(' + ');
    p.shifts.push([Math.round(e.startTime), Math.round(e.value * 1000) / 1000, what]);
  });
  po('longtask', e => p.longTasks.push([e.startTime, e.duration]));
  const hydrated = el => Object.keys(el).some(k => k.startsWith('__reactFiber$') || k.startsWith('__reactProps$'));
  // usable = a tap would reach it and do something: on screen, enabled, the topmost thing at its centre (no overlay,
  // no skeleton over it) and hydrated (React attached its handlers)
  const tappable = el => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth)
      return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
    const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1);
    const y = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
    const top = document.elementFromPoint(x, y);
    return !!top && (top === el || el.contains(top));
  };
  const tick = () => {
    if (p.usable) return;
    for (const el of document.querySelectorAll(readySelector)) {
      if (hydrated(el) && tappable(el)) {
        p.usable = performance.now();
        return;
      }
    }
    setTimeout(tick, 50);
  };
  tick();
}

async function loadOnce(page, cdp, url, { timeout, expect, ready, healthy }) {
  const reqs = new Map();
  let fromCache = 0;
  const t0 = Date.now();
  const onSent = e => {
    if (!e.request.url.startsWith('data:'))
      reqs.set(e.requestId, { url: e.request.url, type: e.type, bytes: 0, got: 0, at: Date.now() - t0, end: 0 });
  };
  const onResp = e => {
    const r = reqs.get(e.requestId);
    if (r) r.type = e.type;
  };
  const onDone = e => {
    const r = reqs.get(e.requestId);
    if (r) {
      r.bytes = e.encodedDataLength;
      r.end = Date.now() - t0;
    }
  };
  const onData = e => {
    const r = reqs.get(e.requestId);
    if (r) r.got += e.encodedDataLength;
  };
  const onCache = () => fromCache++;
  const onFail = e => {
    const r = reqs.get(e.requestId);
    if (!r) return;
    // a failed or cancelled request still cost what it downloaded
    r.bytes = r.got;
    r.end = Date.now() - t0;
  };
  cdp.on('Network.loadingFailed', onFail);
  cdp.on('Network.dataReceived', onData);
  cdp.on('Network.requestWillBeSent', onSent);
  cdp.on('Network.responseReceived', onResp);
  cdp.on('Network.loadingFinished', onDone);
  cdp.on('Network.requestServedFromCache', onCache);
  try {
    const response = await page.goto(url, { waitUntil: 'load', timeout });
    if (!response || response.status() !== 200) throw new Error(`HTTP ${response?.status() ?? 'no response'}`);
    // let late requests (lazy chunks, idle prefetch) and LCP settle
    // the window must close: every request finished (or failed) and the network quiet, or the bytes are not final
    await page.waitForLoadState('networkidle', { timeout });
    await page.waitForFunction(() => window.__perf?.usable > 0, null, { timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1000);
    const m = await page.evaluate(() => {
      const p = window.__perf;
      const nav = performance.getEntriesByType('navigation')[0];
      const fcp = p.fcp;
      const tbt = p.longTasks.filter(([s]) => s >= fcp).reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
      const lastLong = p.longTasks.reduce((a, [s, d]) => Math.max(a, s + d), 0);
      return {
        fcp,
        lcp: p.lcp || null,
        cls: p.cls,
        tbt,
        // TTI proxy: after the DOM is ready and the last long main-thread task ended
        tti: Math.max(fcp, nav?.domContentLoadedEventEnd ?? 0, lastLong),
        usable: p.usable || null,
        lcpEl: p.lcpEl,
        shifts: p.shifts.sort((a, b) => b[1] - a[1]).slice(0, 3),
        ttfb: nav?.responseStart ?? 0,
        finalUrl: location.pathname,
      };
    });
    // a sample counts only when it is the healthy page: right URL, painted, main control usable
    if (expect && !expect.test(m.finalUrl)) throw new Error(`ended on ${m.finalUrl}`);
    if (!m.fcp || !m.lcp) throw new Error(`no paint (FCP ${m.fcp}, LCP ${m.lcp})`);
    if (!m.usable) throw new Error(`main control never usable (${ready})`);
    if (healthy && !(await page.locator(healthy).count())) throw new Error(`not the healthy page (no ${healthy})`);
    const all = [...reqs.values()];
    // every part of the page must have finished, or its bytes are not final. Only Next's background route prefetches
    // (?_rsc=, for links on screen) may still be streaming; they count with the bytes received so far.
    const prefetch = r => r.type === 'Fetch' && /[?&]_rsc=/.test(r.url);
    for (const r of all) if (!r.end) r.bytes = r.got;
    const open = all.filter(r => !r.end && !prefetch(r));
    if (open.length) throw new Error(`${open.length} request(s) never finished, e.g. ${open[0].url.slice(-60)}`);
    return {
      ...m,
      requests: all.length,
      fromCache,
      transferKB: all.reduce((a, r) => a + r.bytes, 0) / 1024,
      jsKB: all.filter(r => r.type === 'Script').reduce((a, r) => a + r.bytes, 0) / 1024,
      fontKB: all.filter(r => r.type === 'Font').reduce((a, r) => a + r.bytes, 0) / 1024,
      // Chromium classifies the favicon as Other. Count it in the cold image budget too.
      imgKB:
        all
          .filter(r => r.type === 'Image' || new URL(r.url).pathname === '/icon.png')
          .reduce((a, r) => a + r.bytes, 0) / 1024,
      top: all
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 6)
        .map(r => `${Math.round(r.bytes / 1024)}KB ${r.type} ${r.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 80)}`),
      // PERF_DETAIL=1: every request (start / end ms after navigation, bytes), for waterfalls and art budgets
      ...(process.env.PERF_DETAIL === '1'
        ? {
            requestsDetail: all
              .sort((a, b) => a.at - b.at)
              .map(r => ({
                at: r.at,
                end: r.end,
                kb: Math.round(r.bytes / 102.4) / 10,
                type: r.type,
                url: r.url.replace(/^https?:\/\/[^/]+/, ''),
              })),
          }
        : {}),
    };
  } finally {
    cdp.off('Network.requestWillBeSent', onSent);
    cdp.off('Network.responseReceived', onResp);
    cdp.off('Network.loadingFinished', onDone);
    cdp.off('Network.requestServedFromCache', onCache);
    cdp.off('Network.loadingFailed', onFail);
    cdp.off('Network.dataReceived', onData);
  }
}

export async function measure(browser, bases, pageKey, network, viewport, cache) {
  const spec = PAGES[pageKey];
  const base = spec.anon ? bases.public : bases.app;
  const path = typeof spec.path === 'function' ? spec.path() : spec.path;
  const ctx = await browser.newContext({
    ...VIEWPORTS[viewport],
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
    ignoreHTTPSErrors: false,
  });
  try {
    const page = await ctx.newPage();
    await page.addInitScript(collector, spec.ready);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
    const timeout = network === 'slow3g' ? 240_000 : 120_000;
    if (cache === 'warm') {
      // prime the cache unthrottled, as a returning visitor would have it
      await page.goto(base + path, { waitUntil: 'load', timeout });
      await page.waitForLoadState('networkidle', { timeout }).catch(() => undefined);
      await page.goto('about:blank');
    }
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...NETWORKS[network] });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
    return await loadOnce(page, cdp, base + path, {
      timeout,
      expect: spec.expect,
      ready: spec.ready,
      healthy: spec.healthy,
    });
  } finally {
    await ctx.close();
  }
}

const median = xs => {
  const s = xs.filter(x => x != null).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const KEYS = ['fcp', 'lcp', 'cls', 'tbt', 'tti', 'usable', 'ttfb', 'requests', 'transferKB', 'jsKB', 'fontKB', 'imgKB'];

async function main() {
  const { values } = parseArgs({
    options: {
      base: { type: 'string', default: process.env.PERF_BASE_URL ?? 'http://localhost:3200' },
      // a server without mock sign-in, for the signed-out pages (landing, FAQ); defaults to --base
      'public-base': { type: 'string' },
      pages: { type: 'string', default: Object.keys(PAGES).join(',') },
      networks: { type: 'string', default: 'slow4g,slow3g' },
      viewports: { type: 'string', default: 'phone,desktop' },
      caches: { type: 'string', default: 'cold,warm' },
      runs: { type: 'string', default: '1' },
      out: { type: 'string', default: 'reports/perf/results.json' },
      budgets: { type: 'string' },
      budgeted: { type: 'boolean', default: false },
      'public-only': { type: 'boolean', default: false },
    },
  });
  const list = s => s.split(',').filter(Boolean);
  // --budgeted measures the signed-in cases too, against a mock zinc: there is nothing a signed-out run can measure
  if (values.budgeted && values['public-only']) {
    throw new Error('--public-only lists the signed-out pages; --budgeted measures what the budgets file names');
  }
  const pages = list(values.pages).filter(p => !values['public-only'] || PAGES[p]?.public);
  const budgets = values.budgets ? JSON.parse(readFileSync(values.budgets, 'utf8')) : null;
  // --budgeted: measure exactly the cases the budgets file names (the CI gate); otherwise every combination
  const cases = values.budgeted
    ? Object.entries(budgets ?? {})
        .filter(([page]) => !page.startsWith('$'))
        .flatMap(([page, byCase]) => Object.keys(byCase).map(key => [page, ...key.split('/')]))
    : pages.flatMap(p =>
        list(values.networks).flatMap(n =>
          list(values.viewports).flatMap(v => list(values.caches).map(c => [p, n, v, c])),
        ),
      );
  const browser = await chromium.launch(
    process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  );
  const results = [];
  // the mock zinc's test hooks this run sets: lifted when the run ends, also after a failure
  const zinc = `http://localhost:${process.env.ZINC_PORT ?? 9202}`;
  const mocked = new Set();
  /** POSTs `body` to a test hook of the mock zinc; rejects with the status when the mock does not take it. */
  const post = async (path, body) => {
    const r = await fetch(zinc + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`${path} on the mock zinc (${zinc}): HTTP ${r.status}`);
  };
  /** the error that ended the measuring, if any (so that the cleanup cannot hide it). */
  let failure;
  try {
    const bases = { app: values.base, public: values['public-base'] ?? values.base };
    const wanted = Number(values.runs);
    // pages that need the mock zinc in a state first: once, before anything is measured (the mock keeps it)
    for (const pageKey of new Set(cases.map(([page]) => page))) {
      const { mock } = PAGES[pageKey];
      if (!mock) continue;
      // noted first: the mock may have applied the hook when its answer is lost
      mocked.add(mock.post);
      await post(mock.post, mock.body());
    }
    for (const [pageKey, network, viewport, cache] of cases) {
      // every configured run must be a valid sample; a failed load is retried, at most twice in all
      const runs = [];
      const errors = [];
      for (let attempt = 0; runs.length < wanted && attempt < wanted + 2; attempt++) {
        try {
          runs.push(await measure(browser, bases, pageKey, network, viewport, cache));
        } catch (e) {
          errors.push(e.message.split('\n')[0]);
          console.error(`! ${pageKey} ${network} ${viewport} ${cache}: ${errors.at(-1)}`);
        }
      }
      if (runs.length < wanted) {
        results.push({ page: pageKey, network, viewport, cache, runs: runs.length, failed: errors });
        continue;
      }
      const row = { page: pageKey, network, viewport, cache, runs: runs.length };
      for (const k of KEYS) row[k] = median(runs.map(r => r[k]));
      row.lcpEl = runs[0].lcpEl;
      row.shifts = runs[0].shifts;
      row.finalUrl = runs[0].finalUrl;
      row.top = runs[0].top;
      if (runs[0].requestsDetail) row.requestsDetail = runs[0].requestsDetail;
      results.push(row);
      const ms = v => (v == null ? '  n/a' : `${(v / 1000).toFixed(2)}s`);
      console.log(
        `${pageKey.padEnd(9)} ${network} ${viewport.padEnd(7)} ${cache} | FCP ${ms(row.fcp)} LCP ${ms(row.lcp)} ` +
          `usable ${ms(row.usable)} TTI~ ${ms(row.tti)} TBT ${Math.round(row.tbt)}ms CLS ${row.cls.toFixed(3)} | ` +
          `${row.requests} req ${Math.round(row.transferKB)}KB (JS ${Math.round(row.jsKB)}KB) | LCP: ${row.lcpEl}` +
          (row.cls >= 0.05 ? ` | shifts: ${JSON.stringify(row.shifts)}` : ''),
      );
    }
  } catch (e) {
    failure = e;
    throw e;
  } finally {
    // a mock zinc that stays up after the run (a local one) must not keep answering with that state
    for (const path of mocked) {
      await post(path, {}).catch(e => console.error(`! not reset, ${e.message}`));
    }
    await browser.close().catch(e => {
      if (failure === undefined) throw e;
      console.error(`! closing the browser: ${e.message}`);
    });
  }
  mkdirSync(dirname(values.out), { recursive: true });
  writeFileSync(values.out, JSON.stringify(results, null, 2));
  if (values.budgets) {
    const failures = checkBudgets(results, budgets);
    if (failures.length) {
      console.error(`\nPerformance budget FAILED (${failures.length}):\n  ${failures.join('\n  ')}`);
      process.exit(1);
    }
    console.log('\nPerformance budgets: all within budget.');
  }
}

/** budgets: { "<page>": { "<network>/<viewport>/<cache>": { "lcp": ms, "usable": ms, "cls": n, "jsKB": n, ... } } } */
export function checkBudgets(results, budgets) {
  const failures = [];
  for (const [page, byCase] of Object.entries(budgets)) {
    if (page.startsWith('$')) continue;
    for (const [key, limits] of Object.entries(byCase)) {
      const [network, viewport, cache] = key.split('/');
      const row = results.find(
        r => r.page === page && r.network === network && r.viewport === viewport && r.cache === cache,
      );
      if (!row) {
        failures.push(`${page} ${key}: not measured`);
        continue;
      }
      if (row.failed) {
        failures.push(`${page} ${key}: only ${row.runs} valid load(s): ${row.failed.join('; ')}`);
        continue;
      }
      for (const [metric, max] of Object.entries(limits)) {
        const v = row[metric];
        if (v == null) failures.push(`${page} ${key} ${metric}: no value`);
        else if (v > max) failures.push(`${page} ${key} ${metric}: ${round(v)} > budget ${max}`);
      }
    }
  }
  return failures;
}

const round = v => (v < 10 ? v.toFixed(3) : Math.round(v));

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => {
    console.error(e);
    process.exit(1);
  });
}
