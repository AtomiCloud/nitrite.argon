// Run from the project root with Bun. PW_CHROMIUM_PATH can select a system Chromium.
// Use the production painter directly, without a Next server or real-time animation.
import { chromium } from '@playwright/test';
import { createRequire } from 'node:module';
import { mkdir, readdir } from 'node:fs/promises';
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

async function posters(name, still) {
  const widths = name === 'hero' ? [480, 600, 672, 960, 1008, 1200] : [480, 960, 1088];
  await mkdir(join(root, name), { recursive: true });
  // AVIF keeps a smooth alpha channel without spending most of the
  // poster budget on the fade. Encode from the same transparent first frame.
  await Promise.all(
    widths.map(width =>
      sharp(still)
        .resize(width)
        .avif({
          quality: name === 'hero' ? (width === 1008 ? 35 : 42) : 49,
          effort: name === 'hero' ? (width === 1200 ? 7 : 6) : 4,
        })
        .toFile(join(root, name, 'poster-' + width + '.avif')),
    ),
  );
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
  // Fixed patches in the 1536 × 1024 originals. Moving water at the
  // edges of a pier and the seal passing in front of it are excluded.
  const samples = {
    hero: { pier: [385, 697, 20, 52], deck: [327, 623, 18, 6], train: [310, 555, 40, 30], sea: [253, 757, 55, 40] },
    watch: { pier: [452, 615, 26, 44], deck: [368, 561, 65, 10], train: [357, 503, 32, 18], sea: [370, 720, 120, 12] },
    catch: { pier: [204, 615, 40, 62], deck: [119, 551, 90, 10], train: [122, 492, 36, 23], sea: [144, 730, 56, 30] },
  };
  for (const [scene, regions] of Object.entries(samples)) {
    await page.evaluate(
      async ({ scene, regions }) => {
        const canvas = document.querySelector('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const draw = window.art.painter(canvas, scene, await window.art.loadLayers(scene));
        const pixels = region => context.getImageData(...region).data;
        draw(0);
        const pier = pixels(regions.pier);
        const deck = pixels(regions.deck);
        const train = pixels(regions.train);
        const sea = pixels(regions.sea);
        const changed = (region, initial) => pixels(region).some((value, i) => value !== initial[i]);
        for (let frame = 1; frame <= 150; frame++) {
          draw((window.art.duration * frame) / 150);
          if (changed(regions.deck, deck)) throw new Error(scene + ' deck moved at frame ' + frame);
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
    await posters(name, still);
    if (process.argv.includes('--posters-only')) continue;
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
if (!railOnly && !process.argv.includes('--posters-only')) await edges();
