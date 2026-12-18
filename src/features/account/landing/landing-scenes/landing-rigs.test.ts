import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

type Property = { a: number; k: number | number[] | { t: number; s: number[] }[] };
type Layer = { ind: number; parent?: number; nm: string; ty: number; ks: Record<string, Property> };
type Rig = {
  w: number;
  h: number;
  fr: number;
  ip: number;
  op: number;
  layers: Layer[];
  assets: { p: string; u: string }[];
  markers: { tm: number; cm: string; dr: number }[];
};
const scenes = ['hero', 'pick', 'relax', 'watch', 'catch', 'inbox', 'why', 'cta'];
const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
function sample(property: Property, frame: number): number[] {
  if (!property.a) return Array.isArray(property.k) ? (property.k as number[]) : [property.k as number];
  const keys = property.k as { t: number; s: number[] }[];
  const previous = keys.filter(key => key.t <= frame).at(-1)!;
  const next = keys.find(key => key.t > frame);
  if (!next || next.s.every((n, i) => n === previous.s[i])) return previous.s;
  return previous.s.map((n, i) => n + ((next.s[i] - n) * (frame - previous.t)) / (next.t - previous.t));
}

describe.each(scenes)('%s Lottie export', scene => {
  const directory = join(process.cwd(), 'public/brand/landing-lottie', scene);
  const file = join(directory, 'animation.json');
  const rig: Rig = JSON.parse(readFileSync(file, 'utf8'));

  it('ships a complete animation and its images within 250KB', () => {
    // arrange
    const bytes =
      statSync(file).size + rig.assets.reduce((sum, asset) => sum + statSync(join(directory, asset.p)).size, 0);
    // act / assert
    expect(bytes).toBeLessThan(250_000);
    expect([rig.w, rig.h, rig.fr, rig.ip, rig.op]).toEqual([960, 640, 30, 0, 300]);
    expect(rig.assets.every(asset => /^[a-z-]+\.webp$/.test(asset.p) && asset.u === '')).toBe(true);
  });

  it('connects real body and face layers through a valid joint hierarchy', () => {
    // arrange
    const byId = new Map(rig.layers.map(layer => [layer.ind, layer]));
    // act
    const names = rig.layers.map(layer => layer.nm);
    for (const layer of rig.layers) {
      const seen = new Set([layer.ind]);
      let ancestor = layer.parent;
      while (ancestor !== undefined) {
        expect(byId.has(ancestor)).toBe(true);
        expect(seen.has(ancestor)).toBe(false);
        seen.add(ancestor);
        ancestor = byId.get(ancestor)!.parent;
      }
    }
    // assert
    expect(byId.size).toBe(rig.layers.length);
    for (const part of ['body', 'head', 'near-flipper', 'far-flipper', 'mouth']) {
      expect(names).toContain(`${part} joint`);
      expect(names).toContain(part);
    }
  });

  if (scene === 'pick')
    it('keeps the small train settled at the poster and loop boundaries', () => {
      const train = rig.layers.find(layer => layer.nm === 'train joint')!;
      const anchor = sample(train.ks.a, 0);
      expect(sample(train.ks.p, 0)).toEqual(anchor);
      for (const frame of [0, 60, 300]) expect(sample(train.ks.p, frame)).toEqual(anchor);
      const middle = sample(train.ks.p, 30);
      expect(Math.hypot(middle[0] - anchor[0], middle[1] - anchor[1])).toBeLessThanOrEqual(14);
      expect(middle[0]).toBeLessThan(anchor[0]);
    });

  if (scene === 'catch' || scene === 'inbox')
    it('starts from the settled poster before easing into anticipation', () => {
      // arrange
      const byId = new Map(rig.layers.map(layer => [layer.ind, layer]));
      // act / assert: invisible bursts may reset; every painted part starts settled
      for (const layer of rig.layers.filter(layer => layer.ty !== 3)) {
        if (layer.ks.o && sample(layer.ks.o, 0)[0] === 0 && sample(layer.ks.o, 60)[0] === 0) continue;
        let ancestor: Layer | undefined = layer;
        while (ancestor) {
          for (const property of Object.values(ancestor.ks).filter(property => property.a === 1)) {
            expect(sample(property, 0), ancestor.nm).toEqual(sample(property, 60));
          }
          ancestor = ancestor.parent === undefined ? undefined : byId.get(ancestor.parent);
        }
      }
    });

  it('joins the calm loop without a visible transform or opacity jump', () => {
    // arrange
    const byId = new Map(rig.layers.map(layer => [layer.ind, layer]));
    // SVG inherits joint matrices, but not opacity from null controllers.
    const invisible = (layer: Layer) =>
      layer.ks.o && sample(layer.ks.o, 60)[0] === 0 && sample(layer.ks.o, 300)[0] === 0;
    // act / assert
    expect(rig.markers).toEqual([
      { tm: 0, cm: 'entrance', dr: 60 },
      { tm: 60, cm: 'idle', dr: 240 },
    ]);
    for (const layer of rig.layers.filter(layer => layer.ty !== 3 && !invisible(layer))) {
      let ancestor: Layer | undefined = layer;
      while (ancestor) {
        for (const property of Object.values(ancestor.ks).filter(property => property.a === 1)) {
          expect(sample(property, 60), ancestor.nm).toEqual(sample(property, 300));
        }
        ancestor = ancestor.parent === undefined ? undefined : byId.get(ancestor.parent);
      }
    }
  });

  it('puts fades on painted layers and keeps the scenery stationary', () => {
    // arrange
    const background = rig.layers.find(layer => layer.nm === 'background')!;
    const byId = new Map(rig.layers.map(layer => [layer.ind, layer]));
    // act / assert
    expect(rig.layers.filter(layer => layer.ty === 3 && layer.ks.o.a === 1)).toEqual([]);
    let ancestor: Layer | undefined = background;
    while (ancestor) {
      for (const property of Object.values(ancestor.ks)) expect(property.a).toBe(0);
      ancestor = ancestor.parent === undefined ? undefined : byId.get(ancestor.parent);
    }
  });
});

describe('generated-layer evidence integrity', () => {
  it('binds all 4,816 checked frames to the shipped animation and sprites', () => {
    const root = join(process.cwd(), 'docs/screens/landing-v5');
    const aggregate = JSON.parse(readFileSync(join(root, 'check-report.json'), 'utf8'));
    expect(aggregate.pass).toBe(true);
    expect(aggregate.displayBinding).toBe(true);
    expect(aggregate.probe).toBe(false);
    expect(aggregate.scenes).toHaveLength(16);
    for (const scene of scenes)
      for (const device of ['desktop', 'phone']) {
        const report = JSON.parse(readFileSync(join(root, `${scene}-${device}-frames.json`), 'utf8'));
        const directory = join(process.cwd(), 'public/brand/landing-lottie', scene);
        const measured = JSON.parse(readFileSync('design/landing-v5/display-sizes.json', 'utf8'))[device].scenes[scene];
        expect(report.renderSize, `${scene}/${device}: checked at twice the current display size`).toEqual([
          measured.width,
          measured.height,
        ]);
        expect(report.pass, `${scene}/${device}`).toBe(true);
        expect(report.probe).toBe(false);
        expect(report.rows.map((row: { frame: number }) => row.frame)).toEqual(
          Array.from({ length: 301 }, (_, n) => n),
        );
        expect(report.animationSha256).toBe(sha256(join(directory, 'animation.json')));
        for (const [file, hash] of Object.entries(report.assetsSha256))
          expect(sha256(join(directory, file))).toBe(hash);
        expect(report.totals).toMatchObject({
          frames: 301,
          haloPixels: 0,
          fringePixels: 0,
          jointMissingPixels: 0,
          enclosedJointGapPixels: 0,
        });
        expect(report.boundary.loop300ToNext60.rmse).toBeLessThanOrEqual(0.05);
        expect(report.boundary.loop300ToNext60.maximumChannelDelta).toBeLessThanOrEqual(3);
        expect(report.boundary.loopFrame300Sha256).toBe(report.rows[300].rgbaSha256);
        const layout = JSON.parse(readFileSync('design/landing-v5/layouts/' + scene + '.json', 'utf8'));
        const scale = Math.min(report.renderSize[0] / 960, report.renderSize[1] / 640);
        const offset = [(report.renderSize[0] - 960 * scale) / 2, (report.renderSize[1] - 640 * scale) / 2];
        for (const row of report.rows) {
          expect(row.rgbaSha256).toMatch(/^[a-f0-9]{64}$/);
          for (const joint of row.joints) {
            const declared = layout.joints.find((item: { name: string }) => item.name === joint.name);
            const radius = declared.radius * scale;
            const cx = joint.center[0] * scale + offset[0],
              cy = joint.center[1] * scale + offset[1];
            let samples = 0;
            for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++)
              for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++)
                if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= radius) samples++;
            expect(joint.samples, scene + '/' + device + ' frame ' + row.frame + ' ' + joint.name).toBe(samples);
          }
        }
      }
  });
  it('binds independent visual PASS verdicts to all eight shipped scenes', () => {
    const review = JSON.parse(readFileSync('docs/screens/landing-v5/visual-review.json', 'utf8'));
    expect(review).toMatchObject({ model: 'gpt-6.2-sol', effort: 'high', fastMode: false });
    expect(review.scenes.map((item: { scene: string }) => item.scene).sort()).toEqual([...scenes].sort());
    for (const item of review.scenes) {
      expect(item.verdict).toBe('PASS');
      expect(item.reviewedNativeFrames).toBeGreaterThan(0);
      expect(item.reviewedIndividual400PercentCrops).toBeGreaterThan(0);
      const directory = join('public/brand/landing-lottie', item.scene);
      expect(item.animationSha256).toBe(sha256(join(directory, 'animation.json')));
      for (const [file, hash] of Object.entries(item.assetsSha256)) expect(sha256(join(directory, file))).toBe(hash);
    }
  });

  it('retains separately generated sources at least twice their display size', () => {
    const generation = JSON.parse(readFileSync('design/landing-v5/prompts/generation.json', 'utf8'));
    expect(new Set(generation.map((source: { source: string }) => source.source)).size).toBe(generation.length);
    for (const source of generation) {
      expect(source.tool).toBe('built-in image_gen');
      expect(sha256(source.source)).toBe(source.sourceSha256);
    }
    for (const scene of scenes) {
      const layout = JSON.parse(readFileSync(`design/landing-v5/layouts/${scene}.json`, 'utf8'));
      for (const part of layout.layers) {
        expect(part.source).toMatch(/^design\/landing-v5\/generated\/[a-z-]+\.png$/);
        if (part.sourceStats.staticOccluder) continue;
        expect(part.sourceStats.minimumSourceDensityAt2x).toBeGreaterThanOrEqual(1);
        if (part.anatomy) expect(part.sourceStats.holes.pixels).toBe(0);
        if (!part.plate && !part.translucent) expect(part.sourceStats.edges.partialAfter).toBe(0);
      }
    }
  });
});
