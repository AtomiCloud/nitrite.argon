// Offline only. libavif 1.4.2 (Nix libavif) with libaom. Keep full-resolution
// transparency for the painted edges. Poster backgrounds need less alpha detail.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';

export async function encodeArt(image, file, quality, maxBytes, alphaOffset = 4) {
  const input = await image.png().toBuffer();
  // Repainting, a different Chromium rasterizer or an encoder upgrade can
  // change the size. Never silently export an over-budget replacement.
  for (let q = quality; q >= 20; q--) {
    execFileSync(
      'avifenc',
      [
        '-j',
        '1',
        '-s',
        '5',
        '-y',
        '420',
        '-q',
        String(q),
        '--qalpha',
        String(q + alphaOffset),
        '--ignore-icc',
        '--stdin',
        '--input-format',
        'png',
        '-o',
        file,
      ],
      { input },
    );
    if (statSync(file).size <= maxBytes) return;
  }
  throw new Error('Review the artwork and encoding settings for ' + file);
}
