type Matrix = [number, number, number, number, number, number];
type Mask = { width: number; height: number; rgba: Uint8Array; imageMatrix: Matrix };
export function canonicalizeInteriorPaint(data: Uint8Array, width: number, height: number): number;
export function hardenEdges(
  data: Uint8Array,
  width: number,
  height: number,
  threshold?: number,
): { partialBefore: number; partialAfter: number };
export function interiorHoles(
  data: Uint8Array,
  width: number,
  height: number,
  threshold?: number,
): { count: number; pixels: number };
type HoleRegion = {
  pixels: number;
  center: number[];
  bounds: { left: number; top: number; width: number; height: number };
};
export function interiorHoleRegions(data: Uint8Array, width: number, height: number, threshold?: number): HoleRegion[];
export function enclosedJointGaps(
  data: Uint8Array,
  width: number,
  height: number,
  centers: number[][],
  radius: number,
): { regions: HoleRegion[]; gaps: HoleRegion[]; pixels: number };
export function measureEdges(
  data: Uint8Array,
  width: number,
  height: number,
): { antialiasPixels: number; haloPixels: number; fringePixels: number };
export function pixelDiff(
  a: Uint8Array,
  b: Uint8Array,
): { rmse: number; maximumChannelDelta: number; channelsOver8: number };
export function referenceFringe(
  actual: Uint8Array,
  reference: Uint8Array,
): { fringePixels: number; maxColourDelta: number };
export function alphaExcess(
  actual: Uint8Array,
  reference: Uint8Array,
): { haloPixels: number; maximumAlphaExcess: number };
export function alphaAt(mask: Mask, point: number[]): number;
export const matrix: {
  multiply(a: Matrix, b: Matrix): Matrix;
  point(m: Matrix, point: number[]): number[];
  inverse(m: Matrix): Matrix;
  image(position: number[], anchor?: number[], degrees?: number): Matrix;
};
export function measureJoint(
  joint: { parent: string; a: string; b: string; point: number[]; radius: number },
  transforms: Record<string, Matrix>,
  masks: Record<string, Mask>,
  scale: number,
  offset?: number[],
): { samples: number; missingA: number; missingB: number; center: number[] };
