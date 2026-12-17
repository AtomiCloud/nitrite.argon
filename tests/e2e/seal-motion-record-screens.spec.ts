import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Seal motion recordings for the PR (docs/screens/seal-motion/):
 *  - *.webm screen recordings (Playwright recordVideo) of the real pages
 *  - filmstrip-*.png: frames side by side, taken by pausing the seal's animations and seeking them,
 *    so every frame is exact and the motion can be reviewed as a still
 *  - <usage>/compare-<size>.png: BunnyBooker | before | after, from the PNGs in each usage folder
 *   SEAL_RECORD=1 pnpm exec playwright test --project=screens tests/e2e/seal-motion-record-screens.spec.ts
 */
test.skip(!process.env.SEAL_RECORD, 'set SEAL_RECORD=1');
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const OUT = 'docs/screens/seal-motion';
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const success = () =>
  `/bookings/purchase/success?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001&booking=${booking(1)}`;

async function centre(page: Page, seal: Locator) {
  await seal.waitFor();
  await seal.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await expect(seal).toHaveAttribute('data-live', '');
}

/** Record one clip: `act` drives the page while the video runs. */
async function record(
  browser: Browser,
  baseURL: string,
  name: string,
  size: { width: number; height: number },
  act: (page: Page) => Promise<void>,
) {
  const dir = `test-results/seal-video-${name}`;
  await rm(dir, { recursive: true, force: true });
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    reducedMotion: 'no-preference',
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
    recordVideo: { dir, size },
  });
  const page = await context.newPage();
  await act(page);
  await context.close();
  const [file] = await readdir(dir);
  await rename(`${dir}/${file}`, `${OUT}/${name}.webm`);
}

/** Pause every animation in the seal and seek to `t` ms; returns the element screenshot. */
async function frameAt(seal: Locator, t: number, setup?: (el: HTMLElement, t: number) => void) {
  await seal.evaluate(
    (el, [t, setupSrc]) => {
      for (const a of el.getAnimations({ subtree: true })) {
        if (a instanceof CSSTransition) {
          a.finish(); // the fade-in once layers decode: always fully shown
          continue;
        }
        a.pause();
        a.currentTime = t as number;
      }
      if (setupSrc) new Function('el', 't', `(${setupSrc})(el, t)`)(el, t);
    },
    [t, setup?.toString()] as const,
  );
  const page = seal.page();
  await page.waitForTimeout(40);
  // the seal is staged alone (see stage()); clip generously so sparkles and z's are never cut
  const b = (await seal.boundingBox())!;
  const pad = b.width * 0.24;
  return page.screenshot({
    animations: 'allow',
    clip: { x: b.x - pad, y: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad },
  });
}

/**
 * Stage one seal alone for frame capture: wait until its three layers have decoded (so no frame is
 * blank or half-painted), then lift it, the same size for every strip, onto a plain cream backdrop
 * above the page (no stray page edges in the crop). Its animations keep running untouched.
 */
async function stage(seal: Locator): Promise<Locator> {
  await seal.evaluate(async el => {
    await Promise.all([...el.querySelectorAll('img')].map(img => img.decode().catch(() => undefined)));
    while (el.hasAttribute('data-pending')) await new Promise(r => setTimeout(r, 50));
    const back = document.createElement('div');
    Object.assign(back.style, { position: 'fixed', inset: '0', background: '#FFFDF9', zIndex: '2147483646' });
    document.body.append(back);
    // out of its page container (a transformed ancestor would trap position:fixed under the backdrop),
    // and without the entrance (a seek-based strip shows the loop, not the arrival)
    el.removeAttribute('data-enter');
    el.setAttribute('data-staged', '');
    document.body.append(el);
    Object.assign((el as HTMLElement).style, {
      position: 'fixed',
      left: '50%',
      top: '50%',
      width: '280px',
      margin: '0',
      translate: '-50% -50%',
      zIndex: '2147483647',
    });
  });
  return seal.page().locator('[data-staged]');
}

/** Fine-grained frames for the animated previews (scripts/brand/frames-to-webp.mjs builds them). */
async function dumpFrames(seal: Locator, name: string, times: number[]) {
  const dir = `test-results/seal-frames/${name}`;
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const [i, t] of times.entries())
    await writeFile(`${dir}/frame-${String(i).padStart(3, '0')}.png`, await frameAt(seal, t));
}

/** Lay frames out side by side with their timestamps and save one PNG. */
async function filmstrip(page: Page, name: string, title: string, frames: { label: string; png: Buffer }[]) {
  const cells = frames
    .map(
      f =>
        `<figure><img src="data:image/png;base64,${f.png.toString('base64')}"><figcaption>${f.label}</figcaption></figure>`,
    )
    .join('');
  await page.setViewportSize({ width: 1600, height: 400 });
  await page.setContent(
    `<style>body{margin:0;background:#FFFDF9;font:600 14px system-ui;color:#15295A}
      h1{font-size:16px;margin:14px 18px 6px}
      .row{display:flex;gap:6px;padding:6px 18px 16px}
      figure{margin:0;flex:1;min-width:0;text-align:center}
      img{width:100%;height:auto;display:block;background:#fff6ea;border-radius:10px}
      figcaption{margin-top:4px;font-variant-numeric:tabular-nums;opacity:.75}</style>
      <h1>${title}</h1><div class="row">${cells}</div>`,
  );
  await page.locator('.row').screenshot({ path: `${OUT}/filmstrip-${name}.png` });
}

test('recordings', async ({ browser, baseURL }) => {
  test.setTimeout(600_000);
  await mkdir(OUT, { recursive: true });
  const desktop = { width: 1280, height: 800 };

  // hover reaction: the hero seal follows the cursor, perks up on hover, squishes on a click
  await record(browser, baseURL!, 'hover-reaction', desktop, async page => {
    await page.goto('/');
    const seal = page.locator('.seal[data-mood=wave]:visible').first();
    await centre(page, seal);
    const b = (await seal.boundingBox())!;
    const cy = b.y + b.height * 0.4;
    await page.waitForTimeout(600);
    for (const [x, y] of [
      [40, cy],
      [40, 60],
      [b.x + b.width / 2, 40],
      [desktop.width - 40, 60],
      [desktop.width - 40, desktop.height - 40],
      [b.x - 120, desktop.height - 40],
    ]) {
      await page.mouse.move(x, y, { steps: 25 });
      await page.waitForTimeout(500);
    }
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
    await page.waitForTimeout(900);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(1200);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(1200);
  });

  // idle loop: breathing, looking around, random blinks, tail drift (the "why us" seal)
  await record(browser, baseURL!, 'idle-loop', desktop, async page => {
    await page.goto('/');
    await centre(page, page.locator('.seal[data-mood=idle]:visible').first());
    await page.waitForTimeout(10_000);
  });

  // wave (hero): friendly tilt + two-beat tail flick
  await record(browser, baseURL!, 'wave', desktop, async page => {
    await page.goto('/');
    await centre(page, page.locator('.seal[data-mood=wave]:visible').first());
    await page.waitForTimeout(6_000);
  });

  // success settle: one squash-and-settle, smiling eyes, sparkle burst, then idle
  await record(browser, baseURL!, 'success-settle', desktop, async page => {
    await page.goto(success());
    await page.locator('.seal').first().waitFor();
    await page.waitForTimeout(4_000);
  });

  // loading: keeping watch over a booking we are still snatching
  await record(browser, baseURL!, 'loading', desktop, async page => {
    await page.goto(`/bookings/${booking(2)}`);
    await centre(page, page.locator('.seal[data-mood=loading]').first());
    await page.waitForTimeout(8_000);
  });

  // worried + sleepy (FAQ seals) on a phone
  await record(browser, baseURL!, 'faq-moods-phone', { width: 390, height: 844 }, async page => {
    await page.goto('/');
    await centre(page, page.locator('.seal[data-mood=worried]').first());
    await page.waitForTimeout(5_500);
    await centre(page, page.locator('.seal[data-mood=sleepy]').first());
    await page.waitForTimeout(6_500);
  });
});

test('filmstrips', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const strip = async (
    name: string,
    title: string,
    path: string,
    selector: string,
    times: number[],
    setup?: (el: HTMLElement, t: number) => void,
    labels?: string[],
    preview?: { step: number; to: number },
  ) => {
    await page.goto(path);
    await centre(page, page.locator(selector).first());
    const seal = await stage(page.locator(selector).first());
    // no random blink in a seek-based strip
    await seal.evaluate(el =>
      el.querySelectorAll('.seal-lid').forEach(l => l.getAnimations().forEach(a => a.cancel())),
    );
    const frames = [];
    for (const t of times)
      frames.push({
        label: labels?.[frames.length] ?? `${(t / 1000).toFixed(2)}s`,
        png: await frameAt(seal, t, setup),
      });
    if (preview) {
      await dumpFrames(seal, name, every(preview.to, preview.step));
      const meta = 'test-results/seal-frames/frames.json';
      const steps = JSON.parse(await readFile(meta, 'utf8').catch(() => '{}'));
      await writeFile(meta, JSON.stringify({ ...steps, [name]: preview.step }));
    }
    await filmstrip(page, name, title, frames);
  };
  const every = (to: number, step: number, from = 0) =>
    Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

  await strip(
    'success-settle',
    'Success: one squash → rise → spring settle, smiling eyes, sparkle burst (then it just breathes)',
    success(),
    '.seal[data-mood=cheer]',
    every(1400, 140),
    undefined,
    undefined,
    { to: 1800, step: 40 },
  );
  await strip(
    'wave',
    'Wave: friendly head tilt + two-beat tail flick, then rest',
    '/',
    '.seal[data-mood=wave]:visible',
    every(2200, 220),
    undefined,
    undefined,
    { to: 5200, step: 80 },
  );
  await strip(
    'idle',
    'Idle: breathes, looks to one side … the other … back (9.6 s loop; blinks are random, not shown)',
    '/',
    '.seal[data-mood=idle]:visible',
    every(9600, 960),
    undefined,
    undefined,
    { to: 9600, step: 160 },
  );
  await strip(
    'loading',
    'Loading (keeping watch): looks left … right …, tail taps slowly (5.6 s loop)',
    `/bookings/${booking(2)}`,
    '.seal[data-mood=loading]',
    every(5600, 560),
    undefined,
    undefined,
    { to: 5600, step: 80 },
  );
  await strip(
    'worried',
    'Worried: bowed head, slanted lids, small fidget, sweat drop',
    '/',
    '.seal[data-mood=worried]',
    every(4800, 480, 600),
    undefined,
    undefined,
    { to: 4800, step: 80 },
  );
  await strip(
    'sleepy',
    'Sleepy: eyes shut, deep slow breaths, nodding, z’s drift up',
    '/',
    '.seal[data-mood=sleepy]',
    every(6400, 640),
    undefined,
    undefined,
    { to: 6400, step: 100 },
  );
  await strip(
    'hover-look',
    'Cursor: the head turns toward the pointer (left → right), perks up on hover',
    '/',
    '.seal[data-mood=wave]:visible',
    [0, 1, 2, 3, 4, 5, 6, 7, 8],
    (el, i) => {
      el.querySelector<HTMLElement>('.seal-head-look')!.style.transition = 'none';
      el.querySelector<HTMLElement>('.seal-lift')!.style.transition = 'none';
      for (const a of el.getAnimations({ subtree: true })) a.currentTime = 0;
      el.style.setProperty('--look-x', String(-0.8 + (i as number) * 0.2));
      el.style.setProperty('--look-y', String(i === 4 ? 0 : 0.2));
      el.toggleAttribute('data-hover', i === 4);
    },
    ['cursor far left', '', '', 'cursor left', 'hover', 'cursor right', '', '', 'cursor far right'],
  );
});

/** BB | before | after for every usage folder that has them (BB copied in as bb-<size>.png). */
test('comparisons', async ({ page }) => {
  test.setTimeout(300_000);
  for (const usage of await readdir(OUT, { withFileTypes: true })) {
    if (!usage.isDirectory()) continue;
    for (const size of ['desktop', 'phone'] as const) {
      const dir = `${OUT}/${usage.name}`;
      const cols = (
        [
          ['bb', 'BunnyBooker (reference)'],
          ['before', 'Before'],
          ['after', 'After'],
        ] as const
      ).filter(([k]) => existsSync(`${dir}/${k}-${size}.png`));
      if (!cols.some(([k]) => k === 'after')) continue;
      const imgs = await Promise.all(cols.map(([k]) => readFile(`${dir}/${k}-${size}.png`)));
      const w = size === 'desktop' ? 1440 : 390;
      const h = size === 'desktop' ? 1000 : 844;
      await page.setViewportSize({ width: 1600, height: 900 });
      await page.setContent(
        `<style>body{margin:0;background:#15295A;font:700 15px system-ui;color:#FFFDF9}
          .row{display:flex;gap:14px;padding:14px;width:max-content}
          figure{margin:0;width:${size === 'desktop' ? 720 : 390}px}
          .shot{aspect-ratio:${w}/${h};overflow:hidden;border-radius:10px;background:#fff}
          img{width:100%;display:block}
          figcaption{margin:0 0 8px}</style>
          <div class="row">${cols
            .map(
              ([, label], i) =>
                `<figure><figcaption>${label}</figcaption><div class="shot"><img src="data:image/png;base64,${imgs[i].toString('base64')}"></div></figure>`,
            )
            .join('')}</div>`,
      );
      await page.locator('.row').screenshot({ path: `${dir}/compare-${size}.png` });
    }
  }
});
