import { describe, expect, it } from 'vitest';
import {
  alphaAt,
  alphaExcess,
  canonicalizeInteriorPaint,
  enclosedJointGaps,
  hardenEdges,
  interiorHoles,
  matrix,
  measureEdges,
  measureJoint,
  pixelDiff,
  referenceFringe,
} from '../../scripts/brand/landing-v5-image.mjs';

function square() {
  const data = Buffer.alloc(21 * 21 * 4);
  for (let y = 8; y <= 12; y++) for (let x = 8; x <= 12; x++) data.set([20, 30, 50, 255], (y * 21 + x) * 4);
  return data;
}
function ring(data: Buffer, edge: number, alpha: number, rgb = [20, 30, 50]) {
  for (let y = edge; y <= 20 - edge; y++)
    for (let x = edge; x <= 20 - edge; x++) {
      if (x !== edge && x !== 20 - edge && y !== edge && y !== 20 - edge) continue;
      data.set([...rgb, alpha], (y * 21 + x) * 4);
    }
}
describe('generated-layer verification rejects known visual defects', () => {
  it('rejects an enclosed opening near a joint, including a gap between complete parts', () => {
    const data = square();
    for (let x = 9; x <= 11; x++) data[(10 * 21 + x) * 4 + 3] = 0;
    const result = enclosedJointGaps(data, 21, 21, [[10, 12]], 4);
    expect(result.pixels).toBe(3);
    expect(result.gaps[0]).toMatchObject({ center: [10, 10], bounds: { left: 9, top: 10, width: 3, height: 1 } });
  });
  it('records closed prop spaces outside joint regions without calling them anatomical gaps', () => {
    const data = square();
    data[(10 * 21 + 10) * 4 + 3] = 0;
    const result = enclosedJointGaps(data, 21, 21, [[1, 1]], 4);
    expect(result.regions).toHaveLength(1);
    expect(result.pixels).toBe(0);
  });
  it('distinguishes open outside space from an enclosed joint gap', () => {
    const data = square();
    for (let x = 7; x <= 10; x++) data[(10 * 21 + x) * 4 + 3] = 0;
    expect(enclosedJointGaps(data, 21, 21, [[10, 10]], 4).pixels).toBe(0);
  });
  it('treats diagonally connected antialias space as outside the silhouette', () => {
    const data = square();
    for (let n = 8; n <= 10; n++) data[(n * 21 + n) * 4 + 3] = 0;
    expect(enclosedJointGaps(data, 21, 21, [[10, 10]], 4).pixels).toBe(0);
  });
  it('retains a sampled interior ink pixel without inventing paint for a transparent hole', () => {
    const data = Buffer.alloc(3 * 3 * 4, 255);
    data.set([55, 60, 85, 101], 4 * 4);
    expect(canonicalizeInteriorPaint(data, 3, 3)).toBe(1);
    expect([...data.subarray(4 * 4, 5 * 4)]).toEqual([55, 60, 85, 255]);
    data.set([0, 0, 0, 0], 4 * 4);
    expect(canonicalizeInteriorPaint(data, 3, 3)).toBe(0);
    expect(data[4 * 4 + 3]).toBe(0);
  });
  it('allows reference ink reconstruction but rejects an added translucent halo', () => {
    const reference = square();
    ring(reference, 7, 80);
    const actual = Buffer.from(reference);
    expect(alphaExcess(actual, reference).haloPixels).toBe(0);
    ring(actual, 6, 80);
    expect(alphaExcess(actual, reference).haloPixels).toBeGreaterThan(0);
  });
  it('measures visible colour instead of amplified RGB in transparent pixels', () => {
    const a = Buffer.from([250, 250, 250, 8]),
      b = Buffer.from([20, 20, 20, 8]);
    expect(referenceFringe(a, b).fringePixels).toBe(0);
    a[3] = b[3] = 255;
    expect(referenceFringe(a, b).fringePixels).toBe(1);
  });
  it('preserves nearly opaque paint instead of replacing it with edge colours', () => {
    const data = Buffer.alloc(5 * 5 * 4);
    for (let i = 0; i < 25; i++) data.set([20, 30, 50, 255], i * 4);
    data.set([250, 240, 230, 254], 12 * 4);
    hardenEdges(data, 5, 5);
    expect([...data.subarray(12 * 4, 13 * 4)]).toEqual([250, 240, 230, 255]);
  });
  it('distinguishes an enclosed hole from ordinary transparent background', () => {
    const data = square();
    expect(interiorHoles(data, 21, 21)).toEqual({ count: 0, pixels: 0 });
    data[(10 * 21 + 10) * 4 + 3] = 0;
    expect(interiorHoles(data, 21, 21)).toEqual({ count: 1, pixels: 1 });
  });
  it.each([80, 200])('allows one AA pixel and rejects a second ring at alpha %s', alpha => {
    const data = square();
    ring(data, 7, alpha);
    expect(measureEdges(data, 21, 21)).toMatchObject({ haloPixels: 0, fringePixels: 0 });
    ring(data, 6, alpha);
    expect(measureEdges(data, 21, 21).haloPixels).toBeGreaterThan(0);
  });
  it('detects a matte-coloured fringe even within the AA boundary', () => {
    const data = square();
    ring(data, 7, 80, [250, 250, 250]);
    expect(measureEdges(data, 21, 21).fringePixels).toBeGreaterThan(0);
  });
  it('finds a one-pixel child gap even when the parent still covers it', () => {
    const identity = matrix.image([0, 0]);
    const body = { width: 16, height: 16, rgba: Buffer.alloc(16 * 16 * 4, 255), imageMatrix: identity };
    const flipper = { ...body, rgba: Buffer.from(body.rgba) };
    const joint = { parent: 'body', a: 'body', b: 'flipper', point: [8, 8], radius: 3 };
    const transforms = { body: identity, flipper: identity };
    expect(measureJoint(joint, transforms, { body, flipper }, 2)).toMatchObject({ missingA: 0, missingB: 0 });
    flipper.rgba[(8 * 16 + 8) * 4 + 3] = 0;
    const broken = measureJoint(joint, transforms, { body, flipper }, 2);
    expect(broken.missingA).toBe(0);
    expect(broken.missingB).toBeGreaterThan(0);
    expect(alphaAt(flipper, [8.5, 8.5])).toBe(0);
  });
  it('maps pixel coordinates through a rotated image and back', () => {
    const m = matrix.image([240, 150], [20, 35], 37);
    const point = matrix.point(matrix.inverse(m), matrix.point(m, [15.5, 70.5]));
    expect(point[0]).toBeCloseTo(15.5, 8);
    expect(point[1]).toBeCloseTo(70.5, 8);
  });
  it('reports exact boundary equality and detects a changed channel', () => {
    const a = square(),
      b = Buffer.from(a);
    expect(pixelDiff(a, b)).toEqual({ rmse: 0, maximumChannelDelta: 0, channelsOver8: 0 });
    b[(10 * 21 + 10) * 4] += 40;
    expect(pixelDiff(a, b)).toMatchObject({ maximumChannelDelta: 40, channelsOver8: 1 });
  });
  it('ignores invisible RGB and detects paint contamination against the generated reference', () => {
    const reference = square(),
      actual = Buffer.from(reference);
    actual[1] = 255;
    expect(pixelDiff(actual, reference).rmse).toBe(0);
    actual[(10 * 21 + 10) * 4] = 240;
    expect(referenceFringe(actual, reference)).toMatchObject({ fringePixels: 1, maxColourDelta: 220 });
  });
});
