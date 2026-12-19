// Run from the project root with Node and Bun on PATH. PW_CHROMIUM_PATH can select a system Chromium.
// Use the production painter directly, without a Next server or real-time animation.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { encodeArt } from './encode-art.mjs';
import { createRequire } from 'node:module';
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { strict as assert } from 'node:assert';

const require = createRequire(createRequire(import.meta.url).resolve('next/package.json'));
const sharp = require('sharp');
const root = 'public/brand/landing';
const out = 'docs/screens/painted-everywhere';
const frames = [0, 18, 38, 55, 75, 92, 95, 112, 131, 149];
const code = execFileSync(
  'bun',
  ['build', 'src/features/account/landing/landing-scenes/paint.ts', '--target=browser'],
  { encoding: 'utf8' },
);

// Keep both social cards in lockstep with the actual hero, including the
// destination board. No second illustration embedded in either JPEG.
async function socialCards(still) {
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
 <rect width="1200" height="630" fill="#fff8eb"/>
 <path d="M0 526Q184 488 429 536T918 532T1340 515V630H0Z" fill="#c9ecec"/>
 <path d="M0 574Q200 539 416 574T855 575T1270 566V630H0Z" fill="#17415b"/>
 <g font-family="DejaVu Sans,sans-serif" fill="#142445">
 <text x="54" y="244" font-weight="bold" font-size="66">SnatcherSeal</text>
 <path d="M59 267Q234 258 457 268" stroke="#f56c56" stroke-width="9" stroke-linecap="round"/>
 <text x="54" y="342" font-size="36">Woodlands ↔ JB Sentral</text>
 <text x="54" y="402" font-size="32" fill="#265d72">Cross-border train tickets</text>
 </g></svg>`);
  const art = await sharp(still).resize(690).png().toBuffer();
  const card = sharp(text)
    .composite([{ input: art, left: 499, top: 85 }])
    .jpeg({ quality: 92, progressive: true });
  for (const name of ['opengraph', 'twitter']) await card.clone().toFile('src/app/' + name + '-image.jpg');
}

async function posters(name, still) {
  // The checked-in hero and cards predate the compressed animation layers.
  // Only replace those masters when deliberately exporting a new hero.
  if (name === 'hero') {
    if (!process.argv.includes('--include-hero')) return;
    await socialCards(still);
  }
  const widths = name === 'hero' ? [480, 600, 672, 960, 1008, 1200] : [480, 960, 1088];
  await mkdir(join(root, name), { recursive: true });
  // AVIF keeps a smooth alpha channel without spending most of the
  // poster budget on the fade. Encode from the same transparent first frame.
  const quality = {
    pick: [39, 33, 34],
    relax: [43, 38, 37],
    watch: [41, 36, 38],
    catch: [39, 36, 36],
    inbox: [36, 31, 33],
    why: [41, 36, 37],
    cta: [39, 34, 34],
  };
  for (const [index, width] of widths.entries()) {
    const image = sharp(still).resize(width);
    if (name === 'hero') {
      await image
        .avif({
          quality: { 480: 31, 600: 32, 672: 32, 960: 33, 1008: 27, 1200: 34 }[width],
          effort: width === 1200 ? 7 : 6,
        })
        .toFile(join(root, name, 'poster-' + width + '.avif'));
    } else {
      await encodeArt(
        image,
        join(root, name, 'poster-v2-' + width + '.avif'),
        quality[name][index],
        [12000, 25000, 30000][index],
        'poster',
      );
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
      .toFile(join(out, 'layers', filename.replace('-v2.avif', '.webp')));
  }
}
for (const folder of ['layers', 'full', 'strips', 'waterline']) await mkdir(join(out, folder), { recursive: true });
if (process.argv.includes('--edges-only')) {
  await edges();
  process.exit(0);
}
async function checkRail(page) {
  // Fixed patches in the 1536 × 1024 originals. Moving water at the
  // edges of a pier and the seal passing in front of it are excluded.
  const left = {
    pier: [429, 708, 29, 70],
    deck: [369, 649, 124, 29],
    train: [374, 452, 136, 80],
    sea: [294, 711, 84, 55],
  };
  const samples = {
    hero: left,
    watch: left,
    catch: {
      pier: [1078, 709, 26, 66],
      deck: [955, 651, 107, 35],
      train: [1255, 491, 63, 43],
      sea: [1150, 715, 90, 55],
    },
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
          if (frame === 38 && !changed(regions.train, train)) throw new Error(scene + ' train stopped');
          if (frame === 38 && !changed(regions.sea, sea)) throw new Error(scene + ' sea stopped');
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
    if (!/^\/brand\/landing\/layers\/[a-z]+-v2\.avif$/.test(path)) return route.abort();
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
  const faces = [];
  for (const name of railOnly ? [] : scenes) {
    await page.evaluate(async scene => {
      window.paint = window.art.painter(document.querySelector('canvas'), scene, await window.art.loadLayers(scene));
    }, name);
    const still = await render(0);
    assert(still.equals(await render(150)), name + ' loop did not close');

    if (!process.argv.includes('--proof-only')) await posters(name, still);
    if (!process.argv.includes('--proof-only') && (name !== 'hero' || process.argv.includes('--include-hero'))) {
      for (const width of [480, 960]) {
        const img = sharp(still).resize(width);
        await img
          .clone()
          .webp({ quality: 84 })
          .toFile('public/brand/landing-v3/' + name + '-' + width + '.webp');
        const step = ['pick', 'relax', 'watch', 'catch', 'inbox'].indexOf(name);
        if (step >= 0) {
          const height = Math.round(([826, 796, 933, 724, 885][step] * width) / 960);
          const quality = width === 480 ? [58, 61, 63, 61, 57] : [55, 58, 59, 59, 54];
          await encodeArt(
            img.resize(width, height, { fit: 'contain', background: '#00000000' }),
            'public/brand/step' + (step + 1) + '-v2-' + width + '.avif',
            quality[step],
            width === 480 ? 25_000 : 60_000,
          );
        }
      }
    }
    if (process.argv.includes('--posters-only')) continue;
    await sharp(still)
      .webp({ quality: 94 })
      .toFile(join(out, 'full', name + '.webp'));

    if (['hero', 'catch', 'watch'].includes(name))
      await sharp(still)
        .extract({ left: name === 'catch' ? 906 : 126, top: 385, width: 558, height: 478 })
        .resize(1116)
        .png()
        .toFile(join(out, 'waterline', name + '.png'));
    const [x, y, w] = await page.evaluate(n => window.art.poses[n], name);
    const left = Math.round(x - 350),
      top = Math.max(0, Math.round(y - w * 0.77 - 327));
    const i = scenes.indexOf(name);
    for (const [j, f] of [0, 92].entries()) {
      const input = await sharp(f ? await render(f) : still)
        .extract({ left, top, width: 700, height: 634 })
        .resize(1400, 1268)
        .png()
        .toBuffer();
      faces.push({ input, left: 1404 * (j + 2 * (i % 2)), top: Math.floor(i / 2) * 1272 });
    }
    if (process.argv.includes('--preview')) continue;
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
  if (faces.length)
    await sharp({ create: { width: 5616, height: 5088, channels: 3, background: '#f7eada' } })
      .composite(faces)
      .webp({ quality: 94 })
      .toFile(join(out, 'faces-2x.webp'));
} finally {
  await browser.close();
}
