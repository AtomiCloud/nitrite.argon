// Run from the project root with Bun. PW_CHROMIUM_PATH can select a system Chromium.
// Use the production painter directly, without a Next server or real-time animation.
import { chromium } from '@playwright/test';
import { createRequire } from 'node:module';
import { mkdir, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { strict as assert } from 'node:assert';

const require = createRequire(createRequire(import.meta.url).resolve('next/package.json'));
const sharp = require('sharp');
const root = 'public/brand/landing';
const out = 'docs/screens/landing-v6';
const frames = [0, 18, 38, 55, 75, 93, 95, 112, 131, 149];
const bundle = await Bun.build({
  entrypoints: ['src/features/account/landing/landing-scenes/paint.ts'],
  target: 'browser',
});
if (!bundle.success) throw new AggregateError(bundle.logs);
const code = await bundle.outputs[0].text();

// Spend the hero's byte budget on the subject. Keep full detail in the
// opaque centre and soften texture under the translucent outer washes.
// Read the production mask so the focus follows changes to the painting.
async function heroPoster(browser, still) {
  const page = await browser.newPage({ viewport: { width: 1536, height: 1024 } });
  try {
    await page.setContent(
      '<body style="margin:0"><div data-scene="hero" class="landing-art" style="background:black"></div>',
    );
    await page.addStyleTag({ path: 'src/features/account/landing/landing-scenes/landing-scenes.css' });
    const mask = await page.screenshot({ omitBackground: true });
    const sharpCentre = await sharp(still)
      .ensureAlpha()
      .composite([{ input: mask, blend: 'dest-in' }])
      .png()
      .toBuffer();
    return sharp(still)
      .blur(20)
      .composite([{ input: sharpCentre }])
      .png()
      .toBuffer();
  } finally {
    await page.close();
  }
}

async function posters(name, still) {
  const widths = name === 'hero' ? [480, 672, 960, 1008, 1200] : [480, 960, 1088];
  await mkdir(join(root, name), { recursive: true });
  for (const width of widths) {
    if (width === 1008) {
      await sharp(still)
        .removeAlpha()
        .resize(width)
        .avif({ quality: 40, effort: 5 })
        .toFile(join(root, name, 'poster-1008.avif'));
      continue;
    }
    const limit =
      name === 'hero' ? { 480: 18500, 672: 26000, 960: 40000, 1200: 55000 }[width] : width === 480 ? 22000 : 80000;
    for (let quality = 84; quality >= 30; quality -= 3) {
      const image = await sharp(still)
        .removeAlpha()
        .resize(width)
        .webp({ quality, effort: 5, smartSubsample: true })
        .toBuffer();
      if (image.length > limit) {
        assert(quality > 30, name + ' poster exceeds budget at ' + width);
        continue;
      }
      await writeFile(join(root, name, 'poster-' + width + '.webp'), image);
      break;
    }
  }
}

// For every transparent asset, show the complete silhouette at twice its native
// size against navy. Keep a margin so light fringes are visible outside the paint.
async function edges() {
  for (const filename of await readdir(join(root, 'layers'))) {
    const layer = sharp(join(root, 'layers', filename));
    const { hasAlpha, width, height } = await layer.metadata();
    if (!hasAlpha) continue;
    const crop = await layer.trim({ threshold: 1, background: '#00000000' }).png().toBuffer();
    const { width: w, height: h } = await sharp(crop).metadata();
    assert(w <= width && h <= height);
    await sharp(crop)
      .resize(w * 2, h * 2)
      .extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#14213d' })
      .flatten({ background: '#14213d' })
      .webp({ quality: 90 })
      .toFile(join(out, 'layers', filename));
  }
}
for (const folder of ['layers', 'full', 'strips']) await mkdir(join(out, folder), { recursive: true });
if (process.argv.includes('--edges-only')) {
  await edges();
  process.exit(0);
}
async function checkRail(page) {
  // Opaque patches in the 1536 × 1024 originals. Moving water at the
  // edges of a pier and the seal passing in front of it are excluded.
  const samples = {
    hero: { pier: [330, 825, 18, 54], train: [310, 725, 40, 30], sea: [150, 911, 100, 48] },
    watch: { pier: [356, 560, 24, 40], train: [357, 516, 32, 18], sea: [370, 664, 120, 16] },
    catch: { pier: [190, 564, 26, 36], train: [122, 492, 36, 23], sea: [144, 673, 56, 60] },
  };
  for (const [scene, regions] of Object.entries(samples)) {
    await page.evaluate(
      async ({ scene, regions }) => {
        const canvas = document.querySelector('canvas');
        const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
        const draw = window.art.painter(canvas, scene, await window.art.loadLayers(scene));
        const pixels = region => context.getImageData(...region).data;
        draw(0);
        const pier = pixels(regions.pier);
        const train = pixels(regions.train);
        const sea = pixels(regions.sea);
        const changed = (region, initial) => pixels(region).some((value, i) => value !== initial[i]);
        for (let frame = 1; frame <= 150; frame++) {
          draw((window.art.duration * frame) / 150);
          if (changed(regions.pier, pier)) throw new Error(scene + ' pier moved at frame ' + frame);
          if (frame === 38 && (!changed(regions.train, train) || !changed(regions.sea, sea)))
            throw new Error(scene + ' train or sea stopped');
        }
      },
      { scene, regions },
    );
  }
}

const railOnly = process.argv.includes('--check-rail');
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route('http://art.test/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/')
      return route.fulfill({ contentType: 'text/html', body: '<canvas width="1536" height="1024"></canvas>' });
    if (path === '/paint.js') return route.fulfill({ contentType: 'text/javascript', body: code });
    if (!/^\/brand\/landing\/layers\/[a-z]+\.webp$/.test(path)) return route.abort();
    return route.fulfill({ path: join('public', path) });
  });
  await page.goto('http://art.test/');
  const scenes = await page.evaluate(async () => {
    window.art = await import('/paint.js');
    return Object.keys(window.art.layers);
  });
  if (railOnly) await checkRail(page);
  const render = async frame =>
    Buffer.from(
      await page.evaluate(index => {
        window.paint((index * window.art.duration) / 150);
        return document.querySelector('canvas').toDataURL().split(',')[1];
      }, frame),
      'base64',
    );
  for (const name of railOnly ? [] : scenes) {
    await page.evaluate(async scene => {
      window.paint = window.art.painter(document.querySelector('canvas'), scene, await window.art.loadLayers(scene));
    }, name);
    const still = await render(0);
    assert(still.equals(await render(150)), name + ' loop did not close');
    await posters(name, name === 'hero' ? await heroPoster(browser, still) : still);
    await sharp(still)
      .webp({ quality: 94 })
      .toFile(join(out, 'full', name + '.webp'));
    const tiles = [];
    for (const [index, frame] of frames.entries()) {
      const input = await sharp(await render(frame))
        .resize(450, 300)
        .png()
        .toBuffer();
      tiles.push({ input, left: (index % 2) * 452, top: Math.floor(index / 2) * 302 });
    }
    await sharp({ create: { width: 902, height: 1508, channels: 3, background: '#fff' } })
      .composite(tiles)
      .webp({ quality: 89 })
      .toFile(join(out, 'strips', name + '.webp'));
  }
} finally {
  await browser.close();
}
if (!railOnly) await edges();
