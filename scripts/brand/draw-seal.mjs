// Compile transparent painted originals. No facial features are drawn at runtime.
// From the repository root run this file with Node, then render-landing.mjs.
import { encodeArt } from './encode-art.mjs';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const sharp = createRequire(createRequire(import.meta.url).resolve('next/package.json'))('sharp');
const source = 'design/painted-seal/';
const out = process.env.ART_DIR || 'public/brand';
const background = '#00000000';
for (const dir of ['seal', 'landing/layers', 'faq']) await mkdir(out + '/' + dir, { recursive: true });
const sheet = source + 'sheet.webp';
const moods = ['idle', 'wave', 'worried', 'sleepy'];
const poses = await Promise.all(
  moods.map((_, i) =>
    sharp(sheet)
      .extract({
        left: i % 2 ? 613 : 0,
        top: i > 1 ? 630 : 0,
        width: 600,
        height: 600,
      })
      .ensureAlpha()
      .raw()
      .toBuffer(),
  ),
);
const raw = { width: 600, height: 600, channels: 4 };
// Register each blink independently to its painted eye sockets. Sample the
// sleeping pose's eyelids and fur only, above the cheeks and whiskers.
// Below each lid, stretch a narrow strip of fur to meet the original muzzle.
const sockets = [
  [
    [228, 250],
    [411, 237],
  ],
  [
    [227, 250],
    [412, 236],
  ],
  [
    [231, 254],
    [412, 251],
  ],
];
const blend = n => Math.max(0, Math.min(1, n));
function frame(mood, row) {
  const index = moods.indexOf(mood);
  const original = poses[index];
  const pixels = Buffer.from(original);
  if (row && mood !== 'sleepy') {
    sockets[index].forEach(([cx, cy], eye) => {
      const sx = eye ? 420 : 226;
      const sy = eye ? 250 : 253;
      // Trace the warm muzzle from the original pose. Its edge is partly
      // hidden by the open eye, so interpolate across the narrow white rim.
      const edge = Array.from({ length: 125 }, (_, column) => {
        for (let dy = 4; dy < 58; dy++) {
          const pos = ((cy + dy) * 600 + cx + column - 62) * 4;
          if (original[pos] - original[pos + 2] > 24) return dy;
        }
        return 58;
      });
      const contour = edge.map((_, i) => {
        const neighbours = edge.slice(Math.max(0, i - 5), i + 6);
        return neighbours.reduce((a, b) => a + b, 0) / neighbours.length;
      });
      for (let y = -56; y <= 54; y++)
        for (let x = -56; x <= 56; x++) {
          const i = ((cy + y) * 600 + cx + x) * 4;
          const distance = Math.hypot(x, y);
          if (distance >= 56) continue;
          const lid = -9 + (x * x) / 145;
          const half = row === 1;
          const border = contour[x + 62];
          const muzzle = half ? 0 : blend((y - border + 3) / 7);
          const cheek = ((cy + edge[x + 62] + 3) * 600 + cx + x) * 4;
          const weight = blend((56 - distance) / 5) * (half ? 1 : blend((border + 7 - y) / 3));
          const cover = half ? blend((lid - y + 2) / 3) : 1;
          const lash = half ? blend(3.5 - Math.abs(y - lid)) * blend((47 - Math.abs(x)) / 4) : 0;
          const dx = half ? x : x * 1.1;
          const dy = y + 7;
          const arc = Math.round((dx * dx) / 135);
          // Cross-fade from the painted lash to clean forehead texture
          // along its curve. Keep the sleeper's raised cheeks out of the mask.
          const under = Math.max(-38, -5 - Math.round(Math.abs(dy - 14 - arc) * 0.7));
          const sampleY = half ? Math.max(-38, Math.round(y * 0.6) - 10) : dy;
          const lidWeight = half
            ? 1
            : blend((19 + arc - dy) / 6) * blend((51 - Math.abs(dx)) / 5) * blend((29 - dy) / 7);
          const j = ((sy + sampleY) * 600 + sx + Math.floor(dx)) * 4;
          const k = ((sy + under) * 600 + sx + x) * 4;
          const f = dx - Math.floor(dx);
          for (let c = 0; c < 3; c++) {
            const sampled = poses[3][j + c] * (1 - f) + poses[3][j + c + 4] * f;
            const texture = sampled * lidWeight + poses[3][k + c] * (1 - lidWeight);
            const texturedLid = texture * (1 - muzzle) + original[cheek + c] * muzzle;
            const shade = original[i + c] * (1 - cover) + texturedLid * cover;
            const paint = shade * (1 - lash) + poses[3][((sy + 4) * 600 + sx) * 4 + c] * lash;
            pixels[i + c] = Math.round(original[i + c] * (1 - weight) + paint * weight);
          }
        }
    });
  }
  return sharp(pixels, { raw }).extract({ left: 60, top: 0, width: 540, height: 599 });
}

const poseQuality = {
  idle: [34, 37, 34],
  wave: [32, 37, 34],
  worried: [34, 38, 35],
  sleepy: [34, 39, 35],
};
async function strip(mood, w, file, mirror = false) {
  const h = Math.round((w * 798) / 720);
  const rows = await Promise.all(
    [0, 1, 2].map(async row => ({
      input: await frame(mood, row).resize(w, h, { fit: 'fill' }).flop(mirror).png().toBuffer(),
      left: 0,
      top: row * h,
    })),
  );
  const image = sharp({ create: { width: w, height: h * 3, channels: 4, background } }).composite(rows);
  const quality = w === 840 ? 31 : poseQuality[mood][w / 360 - 1];
  await encodeArt(image, file, quality, w === 840 ? 40_000 : (w / 360) * 20_000);
}
for (const w of [360, 720, 1080]) {
  for (const mood of moods) await strip(mood, w, out + '/seal/' + mood + '-v2-' + w + '.avif');
  await frame('idle', 0)
    .resize(w)
    .webp({ quality: 90 })
    .toFile(out + '/mascot-' + w + '.webp');
}
await strip('wave', 840, out + '/landing/layers/seal-v2.avif', true);
await strip('wave', 840, out + '/landing/layers/why-v2.avif');
// Keep the expressive action poses intact, including both hind flippers.
// Each is a single painting, with motion supplied by the scene.
const action = { pick: 65, relax: 63, watch: 56, catch: 66, inbox: 63, cta: 60 };
const scenery = {
  arrival: 42,
  bag: 60,
  berth: 42,
  birds: 70,
  desk: 37,
  glints: 80,
  letter: 80,
  phone: 80,
  pier: 54,
  shield: 78,
  sky: 46,
  ticket: 66,
};
for (const [name, quality] of Object.entries({ ...action, ...scenery })) {
  const image = sharp(source + (name in action ? '' : 'layers/') + name + '.webp');
  await encodeArt(
    image,
    out + '/landing/layers/' + name + '-v2.avif',
    quality,
    40_000,
    name === 'sky' ? 'sky' : undefined,
  );
}

// Isolate the face along the painted jaw. Sharpen the face at tiny sizes.
const jaw = Buffer.from(`<svg width="600" height="600" xmlns="http://www.w3.org/2000/svg">
<path fill="white" d="M80 0H555V310L523 316C505 372 411 408 324 409C240 409 143 383 114 322H80Z"/></svg>`);
const head = await sharp(poses[0], { raw })
  .composite([{ input: jaw, blend: 'dest-in' }])
  .png()
  .toBuffer();
for (const w of [48, 96, 192, 384, 512, 180]) {
  const icon = w === 512 || w === 180;
  const logo = sharp(head)
    .extract({ left: 98, top: 6, width: 440, height: 413 })
    .resize(w, icon ? w : Math.round((w * 90) / 96), {
      fit: 'contain',
      background: w === 180 ? '#fff6eb' : background,
    });
  if (w <= 96) logo.sharpen({ sigma: 0.65 });
  if (icon) {
    if (w === 512)
      await logo
        .clone()
        .png()
        .toFile(out + '/logo-512.png');
    if (w === 180) logo.flatten({ background: '#fff6eb' }).removeAlpha();
    const dir = process.env.ART_DIR ? out + '/' : 'src/app/';
    const palette = { palette: true, colours: 256, effort: 10, dither: 0.25, compressionLevel: 9 };
    if (w === 512) {
      await sharp(await logo.png().toBuffer())
        .resize(96)
        .png(palette)
        .toFile(dir + 'icon.png');
    } else {
      // The home-screen PNG must have an opaque RGB IHDR even after quantisation.
      const quantized = await logo.png(palette).toBuffer();
      await writeFile(
        dir + 'apple-icon.png',
        await sharp(quantized).removeAlpha().png({ compressionLevel: 9 }).toBuffer(),
      );
    }
  } else await logo.webp({ quality: w <= 96 ? 82 : 94 }).toFile(out + '/logo-' + w + '.webp');
}
const objects = ['calendar', 'watch', 'ticket', 'mail', 'card', 'refund', 'train', 'passport', 'wait'];
const outcomes = ['cancel', 'search', 'no-ticket', 'lock', 'agreement', 'masked', 'no-mail', 'bin', 'star'];
async function exportObjects(file, names, x, y) {
  for (const [i, name] of names.entries()) {
    const col = i % 3,
      row = Math.floor(i / 3);
    await sharp(source + file)
      .extract({ left: x[col], top: y[row], width: x[col + 1] - x[col], height: y[row + 1] - y[row] })
      .resize(192, 192, { fit: 'contain', background })
      .webp({ quality: name === 'wait' ? 85 : 88 })
      .toFile(out + '/faq/' + (name === 'wait' ? 'wait-v2' : name) + '.webp');
  }
}
await exportObjects('objects.webp', objects, [0, 425, 834, 1254], [0, 418, 836, 1254]);
await exportObjects('outcomes.webp', outcomes, [0, 406, 830, 1254], [0, 428, 822, 1254]);
