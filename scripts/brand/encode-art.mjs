// Offline only. libavif 1.4.2 (Nix libavif) with libaom. Keep full-resolution
// transparency for the painted edges. Poster backgrounds need less alpha detail.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';

const sharp = createRequire(createRequire(import.meta.url).resolve('next/package.json'))('sharp');

// Spend the colour budget on the paper and brushwork. Subtle high-frequency
// contrast compensates for AV1 smoothing, capped at five levels per channel.
// In the faint outer wash, suppress RGB noise from un-premultiplying the canvas.
// Never change alpha: that channel defines the fade over light and dark themes.
async function preserveTexture(input, sky) {
  const image = sharp(input).ensureAlpha();
  const { data, info } = await image.clone().raw().toBuffer({ resolveWithObject: true });
  const soft = await image.clone().blur(4).raw().toBuffer();
  const fine = await image.clone().blur(0.9).raw().toBuffer();
  for (let i = 0; i < data.length; i += 4) {
    const weight = Math.min(1, (data[i + 3] / 255) * 2.5);
    for (let c = i; c < i + 3; c++) {
      const detail = Math.max(-5, Math.min(5, (data[c] - fine[c]) * (sky ? 0.2 : 0.13)));
      const value = weight * (data[c] + detail) + (1 - weight) * soft[c];
      data[c] = Math.max(0, Math.min(255, Math.round(value)));
    }
  }
  const result = sharp(data, { raw: info });
  return (sky ? result.removeAlpha() : result).png().toBuffer();
}

export async function encodeArt(image, file, quality, maxBytes, texture) {
  const png = await image.png().toBuffer();
  const input = texture ? await preserveTexture(png, texture === 'sky') : png;
  const alphaOffset = texture === 'poster' ? -8 : 4;
  // Repainting, a different Chromium rasterizer or an encoder upgrade can
  // change the size. Never silently export an over-budget replacement.
  for (let q = quality; q >= 20; q--) {
    execFileSync(
      'avifenc',
      [
        '-j',
        '1',
        '-s',
        texture ? '2' : '5',
        '-y',
        '420',
        '-q',
        String(q),
        '--qalpha',
        String(q + alphaOffset),
        ...(texture === 'sky' ? ['-a', 'color:tune=iq', '-a', 'color:sharpness=0'] : []),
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
