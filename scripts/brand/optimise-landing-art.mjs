// Usage: bun scripts/brand/optimise-landing-art.mjs <scene> <source.png>
// Originals remain outside the repository; web exports strip metadata and preserve alpha.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const [scene, source] = process.argv.slice(2);
if (!/^(hero|pick|relax|watch|catch|catch-backdrop|inbox|why|cta)$/.test(scene ?? '') || !source) {
  throw new Error('Expected a scene name and source image path');
}
const destination = 'public/brand/landing-v3';
await mkdir(destination, { recursive: true });
for (const width of [480, 960]) {
  let output;
  let quality = 84;
  do {
    output = await sharp(source)
      .resize(width, Math.round((width * 2) / 3), { fit: 'contain', background: '#00000000' })
      .webp({ quality, alphaQuality: 85, effort: 6 })
      .toBuffer();
    quality -= 6;
  } while (output.length > 150_000 && quality >= 54);
  if (output.length > 150_000) throw new Error(`${scene}-${width} exceeds the asset budget`);
  await writeFile(`${destination}/${scene}-${width}.webp`, output);
  console.log(`${scene}-${width}.webp: ${output.length} bytes`);
}
