// Exhaustive real-Lottie SVG renders, not interpolated screenshots or thumbnails.
// Usage: bun scripts/brand/check-landing-v5.mjs [scene]
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { rigs } from '../../design/landing-v5/rigs.mjs';
import {
  sharp,
  measureEdges,
  measureJoint,
  pixelDiff,
  referenceFringe,
  alphaExcess,
  enclosedJointGaps,
  matrix,
} from './landing-v5-image.mjs';
const require = createRequire(import.meta.url),
  requested = process.argv[2];
const probe = process.env.LANDING_PROBE === '1';
const frameNumbers = probe ? [0, 25, 60, 175, 300] : Array.from({ length: 301 }, (_, n) => n);
const suffix = probe ? '-probe' : '';
if (requested && !Object.hasOwn(rigs, requested)) throw new Error('Unknown scene');
const sizes = JSON.parse(await readFile('design/landing-v5/display-sizes.json', 'utf8'));
const evidence = 'docs/screens/landing-v5',
  framesRoot = probe ? 'test-results/landing-v5-probe-frames' : 'test-results/landing-v5-frames';
await mkdir(evidence, { recursive: true });
const player = await readFile(require.resolve('lottie-web/build/player/lottie_light.min.js'));
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/player.js') return new Response(player, { headers: { 'content-type': 'text/javascript' } });
    return new Response(
      '<!doctype html><html><head><style>html,body{margin:0;background:transparent}#stage{width:960px;height:640px}</style></head><body><div id="stage"></div><script src="/player.js"></script></body></html>',
      { headers: { 'content-type': 'text/html' } },
    );
  },
});
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
const all = [];
let failed = false;
try {
  for (const scene of Object.keys(rigs)) {
    if (requested && requested !== scene) continue;
    const directory = `public/brand/landing-lottie/${scene}`;
    const animationSource = await readFile(`${directory}/animation.json`, 'utf8');
    const animationSha256 = createHash('sha256').update(animationSource).digest('hex');
    const data = JSON.parse(animationSource);
    if (!data.meta?.generatedCompleteLayers) throw new Error(`${scene}: generated export required`);
    const layout = JSON.parse(await readFile(`design/landing-v5/layouts/${scene}.json`, 'utf8'));
    const masks = {};
    const references = {};
    for (const layer of layout.layers) {
      const { data: rgba, info } = await sharp(`${directory}/${layer.file}`)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      masks[layer.name] = { ...layer, rgba, width: info.width, height: info.height };
      references[layer.name] = `data:image/png;base64,${(await readFile(layer.referenceFile)).toString('base64')}`;
    }
    // librsvg cannot decode embedded WebP on every host. Losslessly expand the
    // shipped sprite to PNG; the Lottie renderer and exact decoded pixels stay the same.
    for (const asset of data.assets) {
      asset.p = `data:image/png;base64,${(await sharp(`${directory}/${asset.p}`).png().toBuffer()).toString('base64')}`;
      asset.e = 1;
    }
    // Frame 300 is the exact boundary sample; make it visible without wrapping.
    data.op = 301;
    for (const [device, size] of Object.entries(sizes)) {
      const { width, height } = size.scenes[scene],
        scale = Math.min(width / 960, height / 640);
      const offset = [(width - 960 * scale) / 2, (height - 640 * scale) / 2];
      const context = await browser.newContext({
        viewport: { width: size.viewport[0], height: size.viewport[1] },
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${server.port}`);
      await page.evaluate(async data => {
        await Promise.all(
          data.assets.map(
            a =>
              new Promise((resolve, reject) => {
                const i = new Image();
                i.onload = resolve;
                i.onerror = reject;
                i.src = a.p;
              }),
          ),
        );
        const item = window.lottie.loadAnimation({
          container: document.querySelector('#stage'),
          renderer: 'svg',
          loop: false,
          autoplay: false,
          animationData: data,
          rendererSettings: { progressiveLoad: false, preserveAspectRatio: 'xMidYMid meet' },
        });
        window.auditItem = item;
        if (!item.isLoaded) await new Promise(resolve => item.addEventListener('DOMLoaded', resolve));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, data);
      const directoryFrames = `${framesRoot}/${scene}/${device}`;
      await mkdir(directoryFrames, { recursive: true });
      const posterWidths = scene === 'hero' ? [480, 672, 1008, 1200] : [480, 960, 1088];
      const posterWidth = posterWidths.find(candidate => candidate >= width) ?? posterWidths.at(-1);
      const poster = await sharp(`${directory}/poster-${posterWidth}.webp`)
        .resize(width, height)
        .ensureAlpha()
        .raw()
        .toBuffer();
      const opaqueCount = rgba => {
        let count = 0;
        for (let i = 3; i < rgba.length; i += 4) if (rgba[i] >= 250) count++;
        return count;
      };
      const minimumFullCoverage =
        Math.max(...Object.values(masks).map(m => opaqueCount(m.rgba))) * scale * scale * 0.85;
      const minimumCharacterCoverage =
        Math.max(
          ...Object.values(masks)
            .filter(m => m.anatomy)
            .map(m => opaqueCount(m.rgba)),
        ) *
        scale *
        scale *
        0.85;
      const rows = [],
        rowByFrame = new Map(),
        extrema = Object.fromEntries(
          layout.joints.map(j => [j.name, { minimum: Infinity, maximum: -Infinity, minFrame: 0, maxFrame: 0 }]),
        );
      const boundaries = {};
      let previous;
      for (const frame of frameNumbers) {
        if (frame % 50 === 0) console.log(`render ${scene} ${device} ${frame}/300`);
        const snapshot = await page.evaluate(
          ({ frame, width, height, layers, references }) => {
            window.auditItem.goToAndStop(frame, true);
            const live = document.querySelector('#stage svg');
            const transforms = {};
            for (const layer of layers) {
              const element = live.querySelector(`.rig-${layer.name}`);
              const m = element?.transform?.baseVal?.consolidate()?.matrix;
              if (m) transforms[layer.name] = [m.a, m.b, m.c, m.d, m.e, m.f];
            }
            const output = live.cloneNode(true);
            output.removeAttribute('style');
            output.setAttribute('width', width);
            output.setAttribute('height', height);
            output.setAttribute('viewBox', '0 0 960 640');
            const full = new XMLSerializer().serializeToString(output);
            for (const layer of layers)
              if (layer.plate || layer.translucent) output.querySelector(`.rig-${layer.name}`)?.remove();
            const character = new XMLSerializer().serializeToString(output);
            const anatomyOutput = output.cloneNode(true);
            for (const layer of layers) if (!layer.anatomy) anatomyOutput.querySelector(`.rig-${layer.name}`)?.remove();
            const anatomy = new XMLSerializer().serializeToString(anatomyOutput);
            for (const layer of layers) {
              const image = output.querySelector(`.rig-${layer.name} image`);
              if (image) {
                image.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
                image.setAttribute('href', references[layer.name]);
              }
            }
            return { full, character, anatomy, reference: new XMLSerializer().serializeToString(output), transforms };
          },
          { frame, width, height, layers: layout.layers, references },
        );
        const full = await sharp(Buffer.from(snapshot.full)).resize(width, height).ensureAlpha().raw().toBuffer();
        const character = await sharp(Buffer.from(snapshot.character))
          .resize(width, height)
          .ensureAlpha()
          .raw()
          .toBuffer();
        const reference = await sharp(Buffer.from(snapshot.reference))
          .resize(width, height)
          .ensureAlpha()
          .raw()
          .toBuffer();
        const anatomy = await sharp(Buffer.from(snapshot.anatomy)).resize(width, height).ensureAlpha().raw().toBuffer();
        await sharp(full, { raw: { width, height, channels: 4 } })
          .png()
          .toFile(`${directoryFrames}/frame-${String(frame).padStart(3, '0')}.png`);
        const rawEdges = measureEdges(character, width, height);
        const drift = referenceFringe(character, reference);
        const edges = {
          ...rawEdges,
          reconstructionCandidates: rawEdges.haloPixels,
          ...alphaExcess(character, reference),
          outlineContrastPixels: rawEdges.fringePixels,
          fringePixels: drift.fringePixels,
          maxSourceColourDelta: drift.maxColourDelta,
        };
        // Keep sampling and extrema updates in the current device scope.
        const joints = [];
        for (const joint of layout.joints) {
          const check = measureJoint(joint, snapshot.transforms, masks, scale, offset);
          const m = snapshot.transforms[joint.b],
            angle = Math.atan2(m[1], m[0]);
          const extreme = extrema[joint.name];
          if (angle < extreme.minimum) {
            extreme.minimum = angle;
            extreme.minFrame = frame;
          }
          if (angle > extreme.maximum) {
            extreme.maximum = angle;
            extreme.maxFrame = frame;
          }
          joints.push({ name: joint.name, ...check });
        }
        const jointMissingPixels = joints.reduce((n, j) => n + j.missingA + j.missingB, 0);
        const anatomicalCenters = [];
        for (const joint of layout.joints) {
          if (joint.a !== 'body') continue;
          const check = joints.find(item => item.name === joint.name);
          anatomicalCenters.push([check.center[0] * scale + offset[0], check.center[1] * scale + offset[1]]);
        }
        const enclosedGaps = enclosedJointGaps(anatomy, width, height, anatomicalCenters, 40 * scale);
        const coverage = {
          full: opaqueCount(full),
          character: opaqueCount(character),
          minimumFullCoverage,
          minimumCharacterCoverage,
        };
        const row = {
          frame,
          rgbaSha256: createHash('sha256').update(full).digest('hex'),
          edges,
          joints,
          inspections: (layout.inspectionPoints ?? []).map(point => ({
            name: point.name,
            center: matrix.point(snapshot.transforms[point.parent], point.localPoint),
          })),
          jointMissingPixels,
          enclosedGaps,
          coverage,
          previousFrameDiff: previous ? pixelDiff(previous, full) : null,
        };
        rows.push(row);
        rowByFrame.set(frame, row);
        previous = full;
        if ([0, 60, 300].includes(frame)) boundaries[frame] = full;
      }
      // Measure the jump the player actually makes, retaining its transform cache.
      // A fresh first visit to 60 can differ by subpixel rounding from an idle
      // visit to 60; the prior diagnostic is retained below for transparency.
      const nextLoopSvg = await page.evaluate(
        ({ width, height }) => {
          window.auditItem.goToAndStop(60, true);
          const output = document.querySelector('#stage svg').cloneNode(true);
          output.removeAttribute('style');
          output.setAttribute('width', width);
          output.setAttribute('height', height);
          output.setAttribute('viewBox', '0 0 960 640');
          return new XMLSerializer().serializeToString(output);
        },
        { width, height },
      );
      const nextLoop = await sharp(Buffer.from(nextLoopSvg)).resize(width, height).ensureAlpha().raw().toBuffer();
      const boundary = {
        posterAt0: pixelDiff(poster, boundaries[0]),
        frame0To60: pixelDiff(boundaries[0], boundaries[60]),
        loop60To300: pixelDiff(boundaries[60], boundaries[300]),
        loop300ToNext60: pixelDiff(boundaries[300], nextLoop),
        loopFrame300Sha256: createHash('sha256').update(boundaries[300]).digest('hex'),
        loopNext60Sha256: createHash('sha256').update(nextLoop).digest('hex'),
        posterAt300: pixelDiff(poster, boundaries[300]),
      };
      const totals = {
        frames: rows.length,
        haloPixels: rows.reduce((n, r) => n + r.edges.haloPixels, 0),
        fringePixels: rows.reduce((n, r) => n + r.edges.fringePixels, 0),
        jointMissingPixels: rows.reduce((n, r) => n + r.jointMissingPixels, 0),
        enclosedJointGapPixels: rows.reduce((n, r) => n + r.enclosedGaps.pixels, 0),
        jointSamples: rows.reduce((n, r) => n + r.joints.reduce((a, j) => a + j.samples, 0), 0),
      };
      const steady = d => d.rmse <= 0.05 && d.maximumChannelDelta <= 3;
      const qualityPass =
        totals.haloPixels === 0 &&
        totals.fringePixels === 0 &&
        totals.jointMissingPixels === 0 &&
        totals.enclosedJointGapPixels === 0 &&
        rows.every(r => r.coverage.full >= minimumFullCoverage && r.coverage.character >= minimumCharacterCoverage) &&
        steady(boundary.frame0To60) &&
        steady(boundary.loop300ToNext60) &&
        boundary.posterAt0.rmse <= 5 &&
        boundary.posterAt300.rmse <= 5;
      const pass = totals.frames === 301 && qualityPass;
      failed ||= !pass;
      const crops = [];
      const cropTargets = [
        ...layout.joints.map(joint => ({ name: joint.name, track: joint.name })),
        ...(layout.inspectionPoints ?? []),
      ];
      for (const joint of cropTargets) {
        const e = extrema[joint.track],
          chosen = [...new Set([0, e.minFrame, e.maxFrame, 60, 300])];
        const tiles = [];
        for (const frame of chosen) {
          const row = rowByFrame.get(frame),
            check = [...row.joints, ...row.inspections].find(j => j.name === joint.name),
            center = check.center.map((n, i) => n * scale + offset[i]);
          const side = Math.min(96, width, height),
            left = Math.max(0, Math.min(width - side, Math.round(center[0] - side / 2))),
            top = Math.max(0, Math.min(height - side, Math.round(center[1] - side / 2)));
          const tile = await sharp(`${directoryFrames}/frame-${String(frame).padStart(3, '0')}.png`)
            .extract({ left, top, width: side, height: side })
            .resize(side * 4, side * 4, { kernel: 'nearest' })
            .png()
            .toBuffer();
          const cropPath = `${directoryFrames}/joint-${joint.name.replaceAll(' ', '-')}-${frame}.png`;
          await writeFile(cropPath, tile);
          tiles.push(tile);
        }
        const side = 384,
          filename = `${scene}-${device}-${joint.name.replaceAll(' ', '-')}-400pct${suffix}.png`;
        await sharp({ create: { width: side * tiles.length, height: side, channels: 4, background: '#fffdf9' } })
          .composite(tiles.map((input, n) => ({ input, left: n * side, top: 0 })))
          .png()
          .toFile(`${evidence}/${filename}`);
        crops.push({ joint: joint.name, frames: chosen, file: filename, zoom: 4 });
      }
      const summary = {
        animationSha256,
        assetsSha256: Object.fromEntries(layout.layers.map(layer => [layer.file, layer.sha256])),
        scene,
        device,
        viewport: size.viewport,
        renderSize: [width, height],
        scale: 2,
        probe,
        pass,
        qualityPass,
        totals,
        boundary,
        crops,
        extrema,
      };
      await writeFile(
        `${evidence}/${scene}-${device}-frames${suffix}.json`,
        JSON.stringify({ ...summary, rows }, null, 2) + '\n',
      );
      all.push(summary);
      console.log(JSON.stringify({ scene, device, pass, qualityPass, totals, boundary }));
      await context.close();
    }
  }
  await writeFile(
    `${evidence}/${requested ? `${requested}-summary` : 'check-report'}${suffix}.json`,
    JSON.stringify(
      {
        criteria: {
          frames: '0..300 inclusive, real Lottie SVG transforms',
          resolution: 'twice measured CSS size',
          halo: 'additional alpha >1 versus the original hard-alpha paint rendered with identical transforms; raw antialias and thin-ink reconstruction candidates also recorded',
          fringe:
            'premultiplied moving-part RGB delta >32 from original generated paint rendered with identical transforms',
          gap: 'either side of a declared overlap disk below alpha 250, or an 8-connected enclosed transparent component (alpha <128) in the anatomy-only union within 40 artboard pixels of an anatomical pivot; all enclosed anatomical components also recorded',
          boundary:
            'frame 0 -> first 60 and actual frame 300 -> next 60: RMSE <=0.05, max delta <=3; poster at 0 and 300 RMSE <=5; first-60 vs 300 cache drift reported separately',
        },
        probe,
        pass: !failed,
        scenes: all,
      },
      null,
      2,
    ) + '\n',
  );
} finally {
  await browser.close();
  server.stop(true);
}
if (failed) process.exitCode = 1;
