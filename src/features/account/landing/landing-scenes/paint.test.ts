import { readFileSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { duration, layers, painter } from './paint';
import type { Scene } from './landing-scene';

const root = join(process.cwd(), 'public/brand/landing');
const scenes = Object.keys(layers) as Scene[];

it('ships only referenced paintings and every distinct whole seal', () => {
  const shipped = readdirSync(join(root, 'layers')).sort();
  const referenced = [...new Set(Object.values(layers).flat())].map(name => name + '.webp').sort();
  expect(shipped).toEqual(referenced);
  expect(scenes).toEqual(['hero', 'pick', 'relax', 'watch', 'catch', 'inbox', 'why', 'cta']);
  expect(duration).toBe(5000);
});

describe.each(scenes)('%s painting', scene => {
  it('ships a complete set of layers below 250 kB', () => {
    const files = layers[scene].map(name => join(root, 'layers', name + '.webp'));
    expect(layers[scene]).toContain(scene === 'hero' ? 'seal' : scene);
    expect(files.reduce((total, file) => total + statSync(file).size, 0)).toBeLessThan(250_000);
    for (const file of files) expect(readFileSync(file).toString('ascii', 8, 12)).toBe('WEBP');
  });

  it('has responsive stills and keeps the hero lighter than the previous release', () => {
    const budgets =
      scene === 'hero'
        ? [
            [480, 33000],
            [672, 40586],
            [960, 85000],
            [1008, 46546],
            [1200, 105724],
          ]
        : [
            [480, 30000],
            [960, 90000],
            [1088, 90000],
          ];
    for (const [width, limit] of budgets) {
      if (width === 1008) {
        const avif = readFileSync(join(root, scene, 'poster-1008.avif'));
        expect(avif.length).toBeLessThan(limit);
        expect(avif.toString('ascii', 4, 12)).toBe('ftypavif');
        const size = avif.indexOf('ispe');
        expect([avif.readUInt32BE(size + 8), avif.readUInt32BE(size + 12)]).toEqual([1008, 672]);
        continue;
      }
      const image = readFileSync(join(root, scene, 'poster-' + width + '.webp'));
      expect(image.length).toBeLessThan(limit);
      expect(image.toString('ascii', 8, 12)).toBe('WEBP');
      // All stills are opaque, lossy VP8 keyframes.
      expect(image.toString('ascii', 12, 16)).toBe('VP8 ');
      expect(image.readUInt16LE(26)).toBe(width);
      expect(image.readUInt16LE(28)).toBe(Math.round((width * 2) / 3));
    }
  });
});

it.each(scenes.filter(scene => scene !== 'hero'))('%s draws its whole seal once and loops continuously', scene => {
  const images = layers[scene].map(src => ({ src, naturalWidth: 780, naturalHeight: 780 })) as HTMLImageElement[];
  const pup = images.find(image => image.src === scene);
  expect(pup).toBeDefined();
  expect(images[1]).toBe(pup);
  const commands: unknown[][] = [];
  const record = (...args: unknown[]) => commands.push(args);
  const context = {
    beginPath: record,
    moveTo: record,
    bezierCurveTo: record,
    lineTo: record,
    clip: record,
    rect: record,
    transform: record,
    save: record,
    restore: record,
    scale: record,
    setTransform: record,
    translate: record,
    rotate: record,
    fillRect: record,
    drawImage: record,
    createRadialGradient: () => ({ addColorStop: record }),
  };
  const paint = painter(
    { width: 600, height: 400, getContext: () => context } as unknown as HTMLCanvasElement,
    scene,
    images,
  );
  const frame = (ms: number) => {
    paint(ms);
    const calls = commands.splice(0);
    const seal = calls.filter(args => args[0] === pup);
    expect(seal).toHaveLength(1);
    expect(seal[0]).toHaveLength(5); // drawImage(image,x,y,w,h), with no source crop
    return calls;
  };
  expect(frame(0)).toEqual(frame(duration));
  expect(frame(0)).not.toEqual(frame(duration / 4));
  for (const ms of [0, duration / 4, duration / 2, (3 * duration) / 4]) {
    const calls = frame(ms);
    expect(calls.find(args => args[0] === images[0])).toEqual([images[0], -36, -20, 1608, 1072]);
  }
});
