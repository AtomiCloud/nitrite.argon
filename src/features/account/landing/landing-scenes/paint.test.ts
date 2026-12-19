import { readFileSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { duration, layers, painter, poses } from './paint';
import type { Scene } from './landing-scene';

const root = join(process.cwd(), 'public/brand/landing');
const scenes = Object.keys(layers) as Scene[];

it('ships only referenced paintings and every distinct whole seal', () => {
  const shipped = readdirSync(join(root, 'layers')).sort();
  const referenced = [...new Set(Object.values(layers).flat())].map(name => name + '-v2.avif').sort();
  expect(shipped).toEqual(referenced);
  expect(scenes).toEqual(['hero', 'pick', 'relax', 'watch', 'catch', 'inbox', 'why', 'cta']);
  expect(duration).toBe(5000);
});

describe.each(scenes)('%s painting', scene => {
  it('ships a complete set of layers within 120 kB', () => {
    const files = layers[scene].map(name => join(root, 'layers', name + '-v2.avif'));
    expect(layers[scene]).toContain(scene === 'hero' ? 'seal' : scene);
    expect(files.reduce((total, file) => total + statSync(file).size, 0)).toBeLessThanOrEqual(120_000);
    for (const file of files) {
      const layer = readFileSync(file);
      expect(layer.length, file).toBeLessThanOrEqual(40_000);
      expect(layer.toString('ascii', 4, 12)).toBe('ftypavif');
    }
  });

  it('has responsive stills and keeps the hero lighter than the previous release', () => {
    const budgets =
      scene === 'hero'
        ? [
            [480, 11836],
            [600, 16185],
            [672, 18665],
            [960, 30004],
            [1008, 25000],
            [1200, 35000],
          ]
        : [
            [480, 12000],
            [960, 25000],
            [1088, 30000],
          ];
    for (const [width, limit] of budgets) {
      const avif = readFileSync(join(root, scene, (scene === 'hero' ? 'poster-' : 'poster-v2-') + width + '.avif'));
      expect(avif.length).toBeLessThanOrEqual(limit);
      expect(avif.toString('ascii', 4, 12)).toBe('ftypavif');
      const size = avif.indexOf('ispe');
      expect([avif.readUInt32BE(size + 8), avif.readUInt32BE(size + 12)]).toEqual([width, Math.round((width * 2) / 3)]);
      expect(avif.includes('auxl')).toBe(true);
    }
  });
});

it.each(scenes)('%s draws its whole seal once and loops continuously', scene => {
  const blinks = scene === 'hero' || scene === 'why';
  const frameHeight = blinks ? 931 : scene === 'relax' ? 560 : 840;
  const images = layers[scene].map(src => ({
    src,
    naturalWidth: 840,
    naturalHeight: frameHeight * (blinks ? 3 : 1),
  })) as HTMLImageElement[];
  const pup = images.find(image => image.src === (scene === 'hero' ? 'seal' : scene));
  expect(pup).toBeDefined();
  expect(images[1]).toBe(pup);
  const commands: unknown[][] = [];
  const record = (...args: unknown[]) => commands.push(args);
  const context = {
    clearRect: record,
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
    // The only permitted crop is an entire, aspect-correct row. In particular
    // a blink cannot draw a second patch over an already painted face.
    const [, , width] = poses[scene];
    const height = (width * frameHeight) / 840;
    const d = Math.abs((ms % duration) / duration - 0.63);
    const row = !blinks ? 0 : d < 0.009 ? 2 : d < 0.022 ? 1 : 0;
    expect(seal[0]).toEqual([pup, 0, row * frameHeight, 840, frameHeight, -width / 2, -height, width, height]);
    expect(width).toBeLessThanOrEqual(scene === 'relax' ? 985 : 840);
    return calls;
  };
  expect(frame(0)).toEqual(frame(duration));
  expect(frame(0)).not.toEqual(frame(duration / 4));
  for (const ms of [0, duration / 4, duration / 2, duration * 0.615, duration * 0.63, (3 * duration) / 4]) {
    const calls = frame(ms);
    const crossing = scene === 'hero' || scene === 'watch' || scene === 'catch';
    const backdrop = calls.filter(args => args[0] === images[0]);
    expect(backdrop[0]).toEqual(crossing ? [images[0], 0, -84, 1536, 1108] : [images[0], -36, -20, 1608, 1072]);
    expect(backdrop).toHaveLength(crossing ? 2 : 1);
    if (crossing) {
      expect(calls.filter(args => args[0] === images[2])).toEqual([[images[2], 0, 560]]);
      const train = calls.find(args => args[0] === images[3]);
      expect(train?.[2]).toBe(427);
      expect(train?.[1]).not.toBe(frame((ms + 50) % duration).find(args => args[0] === images[3])?.[1]);
    }
  }
});
