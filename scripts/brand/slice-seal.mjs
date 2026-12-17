#!/usr/bin/env bun
/**
 * Slice the owner's seal art into three animation layers: tail (behind), body, head (front).
 * No new art is drawn: every visible pixel at rest is the original. The only added pixels are
 * "underlay" fills hidden under a front layer at rest (body under the chin, tail under the body),
 * copied from the neighbouring art, so a small head tilt or tail flick never opens a gap.
 *
 *   bun scripts/brand/slice-seal.mjs [path/to/brand-assets/mascot.png]
 *
 * Writes public/brand/seal/{tail,body,head}-{360,720,1080}.webp (same trimmed 720×798 box as
 * public/brand/mascot-*.webp, so layers stack 1:1) and src/components/brand/seal-rig.json
 * (eye ellipses, lid colours and pivots in % of that box).
 *
 * sharp is not a direct dependency: it is resolved through next (which ships it). On hosts
 * where its native binary cannot find libstdc++ (e.g. Nix), set LD_LIBRARY_PATH to a gcc lib dir.
 */
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const require = createRequire(createRequire(import.meta.url).resolve('next/package.json'));
const sharp = require('sharp');

const SRC = process.argv[2] ?? '../brand-assets/mascot.png';
const OUT = 'public/brand/seal';
const RIG = 'src/components/brand/seal-rig.json';
const WIDTHS = [360, 720, 1080];

const { data: src, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
if (W !== 1080 || H !== 1350) throw new Error(`expected the 1080×1350 brand mascot, got ${W}×${H}`);

const at = (x, y) => (y * W + x) * 4;
const alpha = (x, y) => src[at(x, y) + 3];
const lum = (x, y) => {
  const i = at(x, y);
  return 0.3 * src[i] + 0.59 * src[i + 1] + 0.11 * src[i + 2];
};
const isInk = (x, y) => alpha(x, y) > 128 && lum(x, y) < 120;

// ── Trim box: the alpha bounding box (matches public/brand/mascot-*.webp) ──────────────────
let minX = W, minY = H, maxX = 0, maxY = 0; // prettier-ignore
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++)
    if (alpha(x, y) > 8) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
const box = { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };

// ── Head: everything above the chin line ─────────────────────────────────────────────────
// The chin has an ink line at the sides that fades out in the middle (soft shadow). Use the
// ink where it exists, and an ellipse fitted to it across the middle.
const HEAD = { cx: 461, a: 387, cy: 637, b: 175, x0: 70, x1: 852 };
const chinEllipse = x => {
  const t = (x - HEAD.cx) / HEAD.a;
  return t * t >= 1 ? HEAD.cy : HEAD.cy + HEAD.b * Math.sqrt(1 - t * t);
};
const chinY = new Float64Array(W).fill(-1);
const chinInked = new Uint8Array(W);
for (let x = HEAD.x0; x <= HEAD.x1; x++) {
  const guess = chinEllipse(x);
  // nearest ink run within ±22px of the fitted curve: take its bottom edge
  let found = -1;
  for (let d = 0; d <= 22 && found < 0; d++)
    for (const y of [Math.round(guess + d), Math.round(guess - d)])
      if (y > 0 && y < H && isInk(x, y)) {
        let yy = y;
        while (yy + 1 < H && isInk(x, yy + 1)) yy++;
        found = yy;
        break;
      }
  chinInked[x] = found >= 0 ? 1 : 0;
  chinY[x] = found >= 0 ? found + 5 : guess + 4; // + the line's soft lower fringe
}
// smooth the ink/ellipse seam (5-tap mean)
const chin = Float64Array.from(chinY, (v, x) => {
  if (v < 0) return v;
  let s = 0, n = 0; // prettier-ignore
  for (let k = -2; k <= 2; k++)
    if (chinY[x + k] >= 0) {
      s += chinY[x + k];
      n++;
    }
  return s / n;
});
const inHead = (x, y) => (x < HEAD.x0 || x > HEAD.x1 ? y < 700 : y <= chin[x]);

// ── Tail: the rear body + fin, behind the main body and the hind flipper ─────────────────
// Flood fill from the fin through non-ink pixels; ink lines bound it (main-body outline on the
// left, hind-flipper outline below). Holes (the spot, the fold line) are filled after.
// The hind flipper's top line fades out at its left end (774,1076): wall it off along the line.
const HIND = [
  [700, 1074],
  [774, 1076],
  [824, 1099],
  [866, 1143],
];
const belowHindFlipperLine = (x, y) => {
  if (x > HIND.at(-1)[0]) return false;
  for (let i = 1; i < HIND.length; i++) {
    const [x0, y0] = HIND[i - 1], [x1, y1] = HIND[i]; // prettier-ignore
    if (x <= x1) return y >= y0 + ((x - x0) / (x1 - x0)) * (y1 - y0) - 2;
  }
  return false;
};
const tailIn = new Uint8Array(W * H);
{
  const stack = [[960, 980]];
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 700 || x >= W || y < 760 || y >= H) continue;
    const k = y * W + x;
    if (tailIn[k] || alpha(x, y) < 128 || isInk(x, y) || inHead(x, y)) continue;
    if (belowHindFlipperLine(x, y)) continue;
    tailIn[k] = 1;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  // fill holes: per row, between the first and last tail pixel, opaque non-body-side pixels
  for (let y = 760; y < H; y++) {
    let l = -1, r = -1; // prettier-ignore
    for (let x = 700; x < W; x++)
      if (tailIn[y * W + x]) {
        if (l < 0) l = x;
        r = x;
      }
    if (l < 0) continue;
    for (let x = l; x <= r; x++) if (alpha(x, y) > 128) tailIn[y * W + x] = 1;
  }
}
const tailPixels = tailIn.reduce((a, b) => a + b, 0);
if (tailPixels < 20_000 || tailPixels > 120_000) throw new Error(`tail fill leaked or missed (${tailPixels}px)`);

// Ink (and its anti-aliased fringe) next to the tail interior goes with the tail, unless it is
// also next to the main body's interior (that is the body's outline, which stays put).
const near = (mask, x, y, r) => {
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx, yy = y + dy; // prettier-ignore
      if (xx >= 0 && yy >= 0 && xx < W && yy < H && mask(xx, yy)) return true;
    }
  return false;
};
const bodyInterior = (x, y) => alpha(x, y) > 128 && !isInk(x, y) && !tailIn[y * W + x] && !inHead(x, y);
const tailOwn = new Uint8Array(W * H);
for (let y = 760; y < H; y++)
  for (let x = 700; x < W; x++) {
    const k = y * W + x;
    if (tailIn[k]) tailOwn[k] = 1;
    else if (
      alpha(x, y) > 0 &&
      !inHead(x, y) &&
      near((a, b) => tailIn[b * W + a], x, y, 9) &&
      !near(bodyInterior, x, y, 6)
    )
      tailOwn[k] = 1;
  }

// ── Compose the three layers ──────────────────────────────────────────────────────────────
const head = Buffer.alloc(W * H * 4);
const body = Buffer.alloc(W * H * 4);
const tail = Buffer.alloc(W * H * 4);
const copy = (dst, x, y, a = 1) => {
  const i = at(x, y);
  dst[i] = src[i];
  dst[i + 1] = src[i + 1];
  dst[i + 2] = src[i + 2];
  dst[i + 3] = Math.round(src[i + 3] * a);
};
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    if (!alpha(x, y)) continue;
    if (inHead(x, y)) {
      // feather the cut across the un-inked middle of the chin (soft shadow, no line)
      const fade = !chinInked[x] && x >= HEAD.x0 && x <= HEAD.x1 ? Math.min(1, (chin[x] - y + 1) / 6) : 1;
      copy(head, x, y, fade);
    } else if (tailOwn[y * W + x]) {
      copy(tail, x, y);
      // the seam with the hind flipper has no ink at its left end: the body keeps a 12px strip of
      // the original tail along it (identical at rest), so a flick slides the tail under it, no gap
      if (belowHindFlipperLine(x, y + 12)) copy(body, x, y);
    } else copy(body, x, y);
  }

const neckFilled = new Uint8Array(W * H); // where the neck underlay was painted (used by the tilt check)
// Underlay 1: the body continues up under the chin (column-wise, from just below the chin), with the
// body's outline carried up both sides, so a tilting head shows a neck, not a flat patch.
{
  const filled = neckFilled;
  for (let x = 150; x <= 775; x++) {
    let sy = Math.ceil(chin[x]) + 10;
    while (sy < chin[x] + 40 && isInk(x, sy)) sy++;
    if (alpha(x, sy) < 128) continue; // a gap beside the shoulder: nothing to extend
    for (let y = Math.floor(chin[x] - 70); y < sy && inHead(x, y); y++) {
      const i = at(x, y);
      if (body[i + 3] === 255) continue;
      // under the feathered, un-inked middle of the chin: the original pixels, so the seam is exact at rest;
      // above that: the body below mirrored upward (keeps its shading, so a lifted head shows no flat band)
      let ry = !chinInked[x] && y >= chin[x] - 8 ? y : sy + Math.min(sy - y, 30);
      if (alpha(x, ry) < 128) ry = sy;
      const si = at(x, ry);
      body[i] = src[si];
      body[i + 1] = src[si + 1];
      body[i + 2] = src[si + 2];
      body[i + 3] = 255;
      filled[y * W + x] = 1;
    }
  }
  // close 1–4px gaps between filled columns (a shoulder sample that landed in the gap beside the chin)
  for (let y = 0; y < H; y++)
    for (let x = 151; x < 775; x++) {
      if (filled[y * W + x] || body[at(x, y) + 3] === 255 || !filled[y * W + x - 1]) continue;
      let g = 1;
      while (g <= 4 && !filled[y * W + x + g]) g++;
      if (g > 4) continue;
      for (let k = 0; k < g; k++) {
        const i = at(x + k, y), j = at(x - 1, y); // prettier-ignore
        body[i] = body[j];
        body[i + 1] = body[j + 1];
        body[i + 2] = body[j + 2];
        body[i + 3] = 255;
        filled[y * W + x + k] = 1;
      }
    }
  const ink = src.subarray(at(275, 800), at(275, 800) + 3); // the chin line
  const INK_W = 6;
  for (let y = 0; y < H; y++) {
    let l = -1, r = -1; // prettier-ignore
    for (let x = 150; x <= 775; x++)
      if (filled[y * W + x]) {
        if (l < 0) l = x;
        r = x;
      }
    if (l < 0) continue;
    // only where the run meets the outside (the silhouette), never mid-body
    const edges = [body[at(l - 1, y) + 3] === 0 ? l : -1, body[at(r + 1, y) + 3] === 0 ? r - INK_W + 1 : -1];
    for (const x0 of edges.filter(e => e >= 0))
      for (let x = x0; x < x0 + INK_W; x++) {
        const i = at(x, y);
        body[i] = ink[0];
        body[i + 1] = ink[1];
        body[i + 2] = ink[2];
      }
  }
}

// Underlay 2: the tail continues ~36px in under the body (colour grown outward from the tail).
{
  const grown = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) if (tailIn[k]) grown[k] = 1;
  for (let step = 0; step < 36; step++) {
    const next = [];
    for (let y = 761; y < H - 1; y++)
      for (let x = 701; x < W - 1; x++) {
        const k = y * W + x;
        if (grown[k] || body[k * 4 + 3] < 255) continue; // only where the body hides it
        let r = 0, g = 0, b = 0, n = 0; // prettier-ignore
        for (const kk of [k - 1, k + 1, k - W, k + W])
          if (grown[kk]) {
            r += tail[kk * 4];
            g += tail[kk * 4 + 1];
            b += tail[kk * 4 + 2];
            n++; // prettier-ignore
          }
        if (n) next.push([k, r / n, g / n, b / n]);
      }
    for (const [k, r, g, b] of next) {
      grown[k] = 1;
      tail[k * 4] = r;
      tail[k * 4 + 1] = g;
      tail[k * 4 + 2] = b;
      tail[k * 4 + 3] = 255;
    }
  }
}

// ── Self-check: tail, body, head stacked ("over") must rebuild the original art ──────────
{
  let worst = 0;
  let off = 0;
  for (let k = 0; k < W * H; k++) {
    const i = k * 4;
    const out = [0, 0, 0, 0];
    for (const layer of [tail, body, head]) {
      const a = layer[i + 3] / 255;
      for (let c = 0; c < 3; c++) out[c] = layer[i + c] * a + out[c] * (1 - a);
      out[3] = a + (out[3] / 255) * (1 - a);
      out[3] *= 255;
    }
    if (src[i + 3] < 250) continue; // only judge the opaque art (edges are anti-aliased either way)
    const d = Math.max(...[0, 1, 2].map(c => Math.abs(out[c] - src[i + c])));
    if (d > 24) {
      off++;
      if (process.env.SEAL_DEBUG) console.log('diff', k % W, Math.floor(k / W), d.toFixed(0));
    }
    worst = Math.max(worst, d);
  }
  console.log(`self-check: ${off} opaque pixels differ by > 24/255 (worst ${worst.toFixed(0)})`);
  if (off > 0) throw new Error('the layers no longer rebuild the original art');
}

// ── Self-check at the tilt extremes: pose the layers at the largest angles the CSS can reach (mood tilt
// + cursor look on the head, a full flick on the tail) and require that no hole opens inside the seal
// (the background never shows through where the art at rest is solid, away from its outer edge).
{
  const HEAD_PIVOT = [HEAD.cx, chin[HEAD.cx] - 30];
  const TAIL_PIVOT = [780, 1050];
  const sampleRotated = (layer, x, y, [px0, py0], deg, dy = 0) => {
    const t = (-deg * Math.PI) / 180;
    const rx = x - px0, ry = y - py0 - dy; // prettier-ignore
    const sx = Math.round(px0 + rx * Math.cos(t) - ry * Math.sin(t));
    const sy = Math.round(py0 + rx * Math.sin(t) + ry * Math.cos(t));
    return sx < 0 || sy < 0 || sx >= W || sy >= H ? 0 : layer[at(sx, sy) + 3];
  };
  // solid interior at rest: opaque, at least 10px from any transparent pixel, and not part of a moving edge
  const solid = new Uint8Array(W * H);
  for (let y = 10; y < H - 10; y++)
    for (let x = 10; x < W - 10; x++) {
      if (alpha(x, y) < 255) continue;
      // only where something must stay behind a moving part: the body itself, and the neck under the
      // chin (between the shoulders). The head's and tail's own outer edges may move away: that is the motion.
      const k = y * W + x;
      const neck = neckFilled[k] === 1;
      if (tailOwn[k] || (inHead(x, y) && !neck)) continue;
      let ok = true;
      for (let d = -10; d <= 10 && ok; d += 5) if (alpha(x + d, y) < 128 || alpha(x, y + d) < 128) ok = false;
      if (ok) solid[y * W + x] = 1;
    }
  // the largest the CSS reaches: mood tilt (≤ 5°) + cursor look (≤ 3.5°) on the head, lifted ≤ 1.2% (cheer + look up)
  const lift = -0.012 * box.height;
  for (const [headDeg, tailDeg, dy] of [
    [-9, -10, lift],
    [9, 6, lift],
    [-9, 6, 0],
    [9, -10, 0],
  ]) {
    let holes = 0;
    for (let y = 600; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!solid[y * W + x]) continue;
        const a = Math.max(
          sampleRotated(head, x, y, HEAD_PIVOT, headDeg, dy),
          body[at(x, y) + 3],
          sampleRotated(tail, x, y, TAIL_PIVOT, tailDeg),
        );
        if (a < 200) {
          holes++;
          if (process.env.SEAL_DEBUG) console.log('hole', x, y);
        }
      }
    console.log(`tilt check head ${headDeg}° tail ${tailDeg}° lift ${dy.toFixed(0)}px: ${holes} holes`);
    if (holes > 0) throw new Error('a hole opens at the tilt extremes');
  }
}

// ── Closed mouth (sleepy): the face's cream laid over the open mouth, column by column, from just
// under the original smile line to just past the mouth's lower edge. The smile line itself stays.
const MOUTH = { x0: 388, x1: 528, y0: 632, y1: 742 };
const mouthPatch = Buffer.alloc((MOUTH.x1 - MOUTH.x0) * (MOUTH.y1 - MOUTH.y0) * 4);
{
  const cream = src.subarray(at(470, 760), at(470, 760) + 3); // the face just below the mouth
  const mw = MOUTH.x1 - MOUTH.x0;
  for (let x = MOUTH.x0; x < MOUTH.x1; x++) {
    let top = -1;
    for (let y = 625; y < 700 && top < 0; y++) if (y > 630 && isInk(x, y)) top = y;
    if (top < 0) continue;
    let bottom = top;
    for (let y = top; y < MOUTH.y1 - 2; y++)
      if (isInk(x, y) || (src[at(x, y)] > 200 && src[at(x, y) + 1] < 170)) bottom = y;
    if (bottom - top < 12) continue; // just the smile line here: leave it
    for (let y = top + 9; y <= bottom + 3 && y < MOUTH.y1; y++) {
      const a = y < top + 11 ? (y - top - 8) / 3 : 1; // soft top edge against the smile line
      const i = ((y - MOUTH.y0) * mw + (x - MOUTH.x0)) * 4;
      mouthPatch[i] = cream[0];
      mouthPatch[i + 1] = cream[1];
      mouthPatch[i + 2] = cream[2];
      mouthPatch[i + 3] = Math.round(255 * a);
    }
  }
}

// ── Rig geometry (in % of the trimmed box) ───────────────────────────────────────────────
const pct = (v, o, s) => +(((v - o) / s) * 100).toFixed(2);
const px = (x, y) => Array.from(src.subarray(at(x, y), at(x, y) + 3));
const hex = rgb => `#${rgb.map(c => c.toString(16).padStart(2, '0')).join('')}`;
// eye ellipses measured on the art: outer edge of the ink ring
const EYES = [
  { x0: 191, x1: 354, y0: 425, y1: 602 },
  { x0: 563, x1: 729, y0: 424, y1: 603 },
];
// lid colours: the mean skin in a ring just outside both eyes (upper half → upper lid, lower → lower lid)
const skinAround = half => {
  const sum = [0, 0, 0];
  let n = 0;
  for (const e of EYES) {
    const cx = (e.x0 + e.x1) / 2, cy = (e.y0 + e.y1) / 2, rx = (e.x1 - e.x0) / 2, ry = (e.y1 - e.y0) / 2; // prettier-ignore
    for (let a = 0; a < 360; a += 3) {
      const t = (a * Math.PI) / 180;
      if (half === 'top' ? Math.sin(t) < 0.3 : Math.sin(t) > -0.5) continue; // sin > 0 = above the centre
      for (const k of [1.12, 1.18, 1.24]) {
        const x = Math.round(cx + Math.cos(t) * rx * k), y = Math.round(cy - Math.sin(t) * ry * k); // prettier-ignore
        if (isInk(x, y) || lum(x, y) < 180) continue;
        const c = px(x, y);
        sum[0] += c[0];
        sum[1] += c[1];
        sum[2] += c[2];
        n++; // prettier-ignore
      }
    }
  }
  return hex(sum.map(v => Math.round(v / n)));
};
const rig = {
  box: { width: 720, height: Math.round((box.height / box.width) * 720) },
  eyes: EYES.map(e => ({
    left: pct(e.x0, box.left, box.width),
    top: pct(e.y0, box.top, box.height),
    width: pct(e.x1 + 1, e.x0, box.width),
    height: pct(e.y1 + 1, e.y0, box.height),
  })),
  lid: { top: skinAround('top'), bottom: skinAround('bottom') },
  pivots: {
    // where the head sits on the body (middle of the chin) and where the tail joins the body
    head: { x: pct(HEAD.cx, box.left, box.width), y: pct(chin[HEAD.cx] - 30, box.top, box.height) },
    tail: { x: pct(780, box.left, box.width), y: pct(1050, box.top, box.height) },
  },
  mouth: {
    left: pct(MOUTH.x0, box.left, box.width),
    top: pct(MOUTH.y0, box.top, box.height),
    width: pct(MOUTH.x1, MOUTH.x0, box.width),
    height: pct(MOUTH.y1, MOUTH.y0, box.height),
  },
};

await mkdir(OUT, { recursive: true });
for (const [name, buf] of [
  ['tail', tail],
  ['body', body],
  ['head', head],
]) {
  const trimmed = sharp(buf, { raw: { width: W, height: H, channels: 4 } }).extract(box);
  const png = await trimmed.png().toBuffer();
  for (const w of WIDTHS)
    await sharp(png)
      .resize({ width: w })
      .webp({ quality: 86, alphaQuality: 100, effort: 6 })
      .toFile(`${OUT}/${name}-${w}.webp`);
}
{
  const mw = MOUTH.x1 - MOUTH.x0;
  const mh = MOUTH.y1 - MOUTH.y0;
  const png = await sharp(mouthPatch, { raw: { width: mw, height: mh, channels: 4 } })
    .png()
    .toBuffer();
  for (const lw of WIDTHS)
    await sharp(png)
      .resize({ width: Math.round((mw * lw) / box.width) })
      .webp({ quality: 90, alphaQuality: 100 })
      .toFile(`${OUT}/mouth-closed-${lw}.webp`);
}
await writeFile(RIG, `${JSON.stringify(rig, null, 2)}\n`);
console.log(JSON.stringify({ box, tailPixels, rig }, null, 2));
