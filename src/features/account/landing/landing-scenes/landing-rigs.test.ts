import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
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
    it('rolls the train from its original poster position and brakes without reversing', () => {
      const train = rig.layers.find(layer => layer.nm === 'train joint')!;
      const anchor = sample(train.ks.a, 0);
      expect(sample(train.ks.p, 0)).toEqual(anchor);
      const positions = [0, 44, 60, 300].map(frame => sample(train.ks.p, frame)[0]);
      expect(positions).toEqual([anchor[0], anchor[0] + 30, anchor[0] + 30, anchor[0] + 30]);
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
