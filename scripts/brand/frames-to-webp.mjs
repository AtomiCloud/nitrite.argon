#!/usr/bin/env bun
/**
 * Turn the seal frame dumps (test-results/seal-frames/<name>/frame-NNN.png, written by
 * tests/e2e/seal-motion-record-screens.spec.ts) into looping animated WebPs for the PR / docs:
 *
 *   bun scripts/brand/frames-to-webp.mjs [framesDir] [outDir]
 *
 * Frame delay = the capture step, read from frames.json if present (default 80 ms).
 * sharp is resolved through next (see slice-seal.mjs for the libstdc++ note).
 */
import { createRequire } from 'node:module';
import { readdir, readFile } from 'node:fs/promises';

const require = createRequire(createRequire(import.meta.url).resolve('next/package.json'));
const sharp = require('sharp');

const framesDir = process.argv[2] ?? 'test-results/seal-frames';
const outDir = process.argv[3] ?? 'docs/screens/seal-motion';
const steps = JSON.parse(await readFile(`${framesDir}/frames.json`, 'utf8').catch(() => '{}'));

for (const name of (await readdir(framesDir, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name)) {
  const files = (await readdir(`${framesDir}/${name}`)).filter(f => f.endsWith('.png')).sort();
  if (files.length < 2) continue;
  // scale to 240px wide: plenty for a PR preview, small files
  const frames = await Promise.all(
    files.map(f => sharp(`${framesDir}/${name}/${f}`).resize({ width: 240 }).png().toBuffer()),
  );
  const delay = steps[name] ?? 80;
  const out = `${outDir}/preview-${name}.webp`;
  await sharp(frames, { join: { animated: true } })
    .webp({ loop: 0, delay: frames.map(() => delay), quality: 80, effort: 6 })
    .toFile(out);
  console.log(`${out}: ${frames.length} frames @ ${delay}ms`);
}
