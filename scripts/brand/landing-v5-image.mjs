import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export function sharp(...args) {
  return createRequire(require.resolve('next/package.json'))('sharp')(...args);
}

export function alphaBounds(data, width, height, threshold = 128) {
  let left = width,
    top = height,
    right = -1,
    bottom = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < threshold) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  if (right < left) throw new Error('Empty generated layer');
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

// Count enclosed transparent components. An anatomical part must be complete;
// do not repair holes by guessing paint or copying a neighbouring poster patch.
export function interiorHoles(data, width, height, threshold = 128) {
  const regions = interiorHoleRegions(data, width, height, threshold, false);
  return { count: regions.length, pixels: regions.reduce((sum, region) => sum + region.pixels, 0) };
}

export function interiorHoleRegions(data, width, height, threshold = 128, diagonal = true) {
  const seen = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const regions = [];
  const dx = [-1, 1, 0, 0, -1, 1, -1, 1],
    dy = [0, 0, -1, 1, -1, -1, 1, 1];
  for (let seed = 0; seed < seen.length; seed++) {
    if (seen[seed] || data[seed * 4 + 3] >= threshold) continue;
    let start = 0,
      end = 1,
      edge = false,
      sumX = 0,
      sumY = 0,
      left = width,
      top = height,
      right = 0,
      bottom = 0;
    queue[0] = seed;
    seen[seed] = 1;
    while (start < end) {
      const index = queue[start++],
        x = index % width,
        y = Math.floor(index / width);
      if (!x || !y || x === width - 1 || y === height - 1) edge = true;
      if (!edge) {
        sumX += x;
        sumY += y;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
      // Avoid per-pixel array allocation while scanning full rendered frames.
      for (let side = 0; side < (diagonal ? 8 : 4); side++) {
        const nx = x + dx[side],
          ny = y + dy[side];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const next = ny * width + nx;
        if (!seen[next] && data[next * 4 + 3] < threshold) {
          seen[next] = 1;
          queue[end++] = next;
        }
      }
    }
    if (!edge)
      regions.push({
        pixels: end,
        center: [sumX / end, sumY / end],
        bounds: { left, top, width: right - left + 1, height: bottom - top + 1 },
      });
  }
  return regions;
}

// Negative space outside a joint (for example between binocular barrels) is
// retained as a diagnostic. Enclosed openings near anatomical pivots are gaps.
export function enclosedJointGaps(data, width, height, centers, radius) {
  const regions = interiorHoleRegions(data, width, height);
  const gaps = regions.filter(region =>
    centers.some(center => Math.hypot(region.center[0] - center[0], region.center[1] - center[1]) <= radius),
  );
  return { regions, gaps, pixels: gaps.reduce((sum, gap) => sum + gap.pixels, 0) };
}

// The generated files already have true alpha. Preserve their unassociated
// paint colours exactly; canonicalise alpha without borrowing neighbouring RGB.
export function hardenEdges(data, width, height, threshold = 128) {
  const input = Buffer.from(data);
  let partialBefore = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4,
        alpha = input[at + 3];
      if (alpha > 0 && alpha < 255) partialBefore++;
      data[at + 3] = alpha >= threshold ? 255 : 0;
      if (!data[at + 3]) data.fill(0, at, at + 3);
    }
  return { partialBefore, partialAfter: 0 };
}

// Lanczos can leave one partially painted ink pixel below the binary cutoff
// inside four solid neighbours. Retain that pixel's OWN existing paint; never
// invent RGB or fill a fully transparent/missing part of the generated art.
export function canonicalizeInteriorPaint(data, width, height) {
  const before = Buffer.from(data);
  let count = 0;
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const pixel = y * width + x,
        at = pixel * 4,
        alpha = before[at + 3];
      if (alpha < 64 || alpha >= 128) continue;
      if ([pixel - 1, pixel + 1, pixel - width, pixel + width].every(n => before[n * 4 + 3] >= 128)) {
        data[at + 3] = 255;
        count++;
      }
    }
  return count;
}

export async function prepareImage(
  source,
  width,
  height,
  { anatomy = false, translucent = false, plate = false, resampleKernel = 'lanczos3' } = {},
) {
  const decoded = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data, info } = decoded;
  const holes = anatomy ? interiorHoles(data, info.width, info.height) : { count: 0, pixels: 0 };
  if (holes.pixels > 4)
    throw new Error(`${source}: incomplete generated anatomy (${holes.pixels} transparent hole pixels)`);
  const bounds = plate
    ? { left: 0, top: 0, width: info.width, height: info.height }
    : alphaBounds(data, info.width, info.height, 16);
  const resized = await sharp(source)
    .extract(bounds)
    .resize(width, height, { fit: 'fill', kernel: resampleKernel })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const referenceRgba = Buffer.from(resized);
  const interiorPaintAlphaCanonicalizations = anatomy ? canonicalizeInteriorPaint(resized, width, height) : 0;
  const edges = translucent || plate ? null : hardenEdges(resized, width, height);
  for (let i = 0; i < resized.length; i += 4) {
    referenceRgba[i + 3] = resized[i + 3];
    if (!resized[i + 3]) referenceRgba.fill(0, i, i + 3);
  }
  const exportedHoles = anatomy ? interiorHoles(resized, width, height) : { count: 0, pixels: 0 };
  if (exportedHoles.pixels)
    throw new Error(`${source}: exported anatomy contains ${exportedHoles.pixels} transparent hole pixels`);
  return {
    rgba: resized,
    referenceRgba,
    stats: {
      sourceWidth: info.width,
      sourceHeight: info.height,
      sourceBounds: bounds,
      resampleKernel,
      width,
      height,
      sourcePinholes: holes,
      interiorPaintAlphaCanonicalizations,
      holes: exportedHoles,
      edges,
    },
  };
}

// Rasterisation legitimately creates a one-device-pixel antialiased boundary.
// A halo is an additional translucent ring beyond that boundary. Report both
// raw AA pixels and forbidden wide/fringed pixels instead of hiding the former.
export function measureEdges(data, width, height) {
  let antialiasPixels = 0,
    haloPixels = 0,
    fringePixels = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4,
        alpha = data[at + 3];
      if (!alpha || alpha === 255) continue;
      antialiasPixels++;
      let nearest,
        nearestDistance = Infinity;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const other = (ny * width + nx) * 4,
            distance = dx * dx + dy * dy;
          if (data[other + 3] >= 250 && distance < nearestDistance) {
            nearest = other;
            nearestDistance = distance;
          }
        }
      if (alpha >= 8 && nearestDistance > 4) haloPixels++;
      if (alpha >= 32 && nearest !== undefined) {
        const luminance = p => 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
        if (Math.abs(luminance(at) - luminance(nearest)) > 32) fringePixels++;
      }
    }
  return { antialiasPixels, haloPixels, fringePixels };
}

export function pixelDiff(a, b) {
  if (a.length !== b.length) throw new Error('Cannot compare different frame dimensions');
  let total = 0,
    maximum = 0,
    changed = 0;
  for (let i = 0; i < a.length; i++) {
    const channel = i % 4,
      at = i - channel;
    const av = channel === 3 ? a[i] : (a[i] * a[at + 3]) / 255;
    const bv = channel === 3 ? b[i] : (b[i] * b[at + 3]) / 255;
    const d = Math.abs(av - bv);
    total += d * d;
    maximum = Math.max(maximum, d);
    if (d > 8) changed++;
  }
  return { rmse: Math.sqrt(total / a.length), maximumChannelDelta: maximum, channelsOver8: changed };
}

export function referenceFringe(actual, reference) {
  let fringePixels = 0,
    maxColourDelta = 0;
  for (let i = 0; i < actual.length; i += 4) {
    if (actual[i + 3] < 8 || reference[i + 3] < 8) continue;
    const delta = Math.max(
      ...[0, 1, 2].map(c =>
        Math.abs((actual[i + c] * actual[i + 3]) / 255 - (reference[i + c] * reference[i + 3]) / 255),
      ),
    );
    maxColourDelta = Math.max(maxColourDelta, delta);
    if (delta > 32) fringePixels++;
  }
  return { fringePixels, maxColourDelta };
}

// Compare against the same geometry rendered from the original hard-alpha
// paint. This preserves intentional thin ink strokes and measures added halos,
// rather than mislabelling their legitimate reconstruction as a feathered mask.
export function alphaExcess(actual, reference) {
  let haloPixels = 0,
    maximumAlphaExcess = 0;
  for (let i = 3; i < actual.length; i += 4) {
    const extra = actual[i] - reference[i];
    maximumAlphaExcess = Math.max(maximumAlphaExcess, extra);
    if (extra > 1) haloPixels++;
  }
  return { haloPixels, maximumAlphaExcess };
}

export function clearanceField(data, width, height) {
  const distance = new Uint16Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      distance[at] = data[at * 4 + 3] < 250 || !x || !y || x === width - 1 || y === height - 1 ? 0 : 32000;
    }
  for (let y = 1; y < height; y++)
    for (let x = 1; x < width; x++) {
      const at = y * width + x;
      distance[at] = Math.min(
        distance[at],
        distance[at - 1] + 1,
        distance[at - width] + 1,
        distance[at - width - 1] + 1,
        distance[at - width + 1] + 1,
      );
    }
  for (let y = height - 2; y >= 0; y--)
    for (let x = width - 2; x >= 0; x--) {
      const at = y * width + x;
      distance[at] = Math.min(
        distance[at],
        distance[at + 1] + 1,
        distance[at + width] + 1,
        distance[at + width + 1] + 1,
        distance[at + width - 1] + 1,
      );
    }
  return distance;
}
export function nearestJointPoint(mask, hint, radius = 8, limit = 100) {
  const { width, height, distance } = mask;
  let best,
    score = Infinity;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (distance[y * width + x] < radius) continue;
      const d = (x - hint[0]) ** 2 + (y - hint[1]) ** 2;
      if (d < score) {
        score = d;
        best = [x + 0.5, y + 0.5];
      }
    }
  if (!best || Math.sqrt(score) > limit) throw new Error(`No complete joint overlap near ${hint}`);
  return best;
}
export const matrix = {
  multiply: (a, b) => [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ],
  point: (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]],
  inverse: m => {
    const d = m[0] * m[3] - m[1] * m[2];
    if (Math.abs(d) < 1e-9) throw new Error('Singular rig matrix');
    return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
  },
  image: (position, anchor = [0, 0], degrees = 0) => {
    const a = (degrees * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    return [c, s, -s, c, position[0] - c * anchor[0] + s * anchor[1], position[1] - s * anchor[0] - c * anchor[1]];
  },
};
export function alphaAt(mask, point) {
  const [x, y] = point,
    ix = Math.floor(x),
    iy = Math.floor(y);
  return ix < 0 || iy < 0 || ix >= mask.width || iy >= mask.height ? 0 : mask.rgba[(iy * mask.width + ix) * 4 + 3];
}

export function measureJoint(joint, transforms, masks, scale, offset = [0, 0]) {
  const parent = masks[joint.parent];
  const parentTransform = matrix.multiply(transforms[joint.parent], matrix.inverse(parent.imageMatrix));
  const center = matrix.point(parentTransform, joint.point);
  const inverses = [matrix.inverse(transforms[joint.a]), matrix.inverse(transforms[joint.b])];
  const radius = joint.radius * scale;
  const cx = center[0] * scale + offset[0],
    cy = center[1] * scale + offset[1];
  let samples = 0,
    missingA = 0,
    missingB = 0;
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++)
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > radius ** 2) continue;
      samples++;
      const point = [(x + 0.5 - offset[0]) / scale, (y + 0.5 - offset[1]) / scale];
      if (alphaAt(masks[joint.a], matrix.point(inverses[0], point)) < 250) missingA++;
      if (alphaAt(masks[joint.b], matrix.point(inverses[1], point)) < 250) missingB++;
    }
  return { samples, missingA, missingB, center };
}
