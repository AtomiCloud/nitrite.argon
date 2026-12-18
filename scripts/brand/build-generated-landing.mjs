// Generated complete layers -> deterministic Lottie + editable SVG + layouts.
import { mkdir, readFile, writeFile, readdir, unlink, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { rigs, rotations } from '../../design/landing-v5/rigs.mjs';
import {
  sharp,
  prepareImage,
  clearanceField,
  nearestJointPoint,
  matrix,
  alphaBounds,
  referenceFringe,
} from './landing-v5-image.mjs';
const OUT = 'public/brand/landing-lottie',
  DESIGN = 'design/landing-v5';
const requested = process.argv[2];
const displaySizes = JSON.parse(await readFile(`${DESIGN}/display-sizes.json`, 'utf8'));
if (requested && requested !== '--report' && !Object.hasOwn(rigs, requested))
  throw new Error('Expected a scene or --report');
const P = k => ({ a: 0, k });
const K = (rows, hold = false) => ({
  a: 1,
  k: rows.map(([t, value], index) => ({
    t,
    s: Array.isArray(value) ? value : [value],
    ...(index < rows.length - 1 ? (hold ? { h: 1 } : { i: { x: [0.55], y: [1] }, o: { x: [0.22], y: [0] } }) : {}),
  })),
});
const transform = (position = [0, 0], anchor = [0, 0], angle = 0) => ({
  p: P([...position, 0]),
  a: P([...anchor, 0]),
  r: P(angle),
  s: P([100, 100, 100]),
  o: P(100),
});
const base = (ind, name, parent) => ({
  ddd: 0,
  ind,
  nm: name,
  cl: `rig-${name.replaceAll(' ', '-')}`,
  ...(parent ? { parent } : {}),
  ip: 0,
  op: 301,
  st: 0,
  sr: 1,
  bm: 0,
});
const svg = (body, width = 960, height = 640) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 960 640">${body}</svg>`;

function eyeOpacity(state, side, wink) {
  const beats = [22, wink && side === 'right' ? 145 : 172];
  const times = [...new Set([0, 60, 300, ...beats.flatMap(t => [t, t + 2, t + 5, t + 7])])].sort((a, b) => a - b);
  return K(
    times.map(t => {
      let frame = 'open';
      for (const beat of beats) {
        if ((t >= beat && t < beat + 2) || (t >= beat + 5 && t < beat + 7)) frame = 'half';
        else if (t >= beat + 2 && t < beat + 5) frame = 'closed';
      }
      return [t, state === frame ? 100 : 0];
    }),
    true,
  );
}
function facialParts(part) {
  const [x, y, w, h] = part.box,
    face = part.face;
  const result = [];
  for (const side of ['left', 'right']) {
    const normalized = face[side] ?? (side === 'left' ? [0.2, 0.4, 0.21, 0.28] : [0.59, 0.45, 0.19, 0.26]);
    if (normalized === false) continue;
    const box = [x + w * normalized[0], y + h * normalized[1], w * normalized[2], h * normalized[3]].map(Math.round);
    for (const state of ['open', 'half', 'closed']) {
      const name = state === 'open' ? `eye-${side}` : state === 'closed' ? `eye-${side}-eyelid` : `eye-${side}-half`;
      result.push({
        name,
        box: state === 'closed' ? [box[0], Math.round(box[1] + box[3] * 0.56), box[2], Math.round(box[3] * 0.16)] : box,
        parent: 'head',
        source: `common-eye-${state}`,
        opacity: face.coveredEyes ? P(0) : eyeOpacity(state, side, face.wink),
        facial: true,
      });
    }
  }
  const m = face.mouthBox ?? [0.38, 0.65, 0.28, 0.25];
  result.push({
    name: 'mouth',
    box: [x + w * m[0], y + h * m[1], w * m[2] * (face.mouthScale ?? 1), h * m[3] * (face.mouthScale ?? 1)].map(
      Math.round,
    ),
    parent: 'head',
    source: `common-mouth-${face.mouth ?? 'open'}`,
    facial: true,
  });
  return result;
}
function control(part, id, parent) {
  const pivot = part.pivot ?? [part.box[0] + part.box[2] / 2, part.box[1] + part.box[3] / 2];
  const ks = transform(pivot, pivot);
  if (rotations[part.motion]) ks.r = K(rotations[part.motion]);
  if (part.motion === 'breathe')
    ks.s = K([
      [0, [100, 100, 100]],
      [60, [100, 100, 100]],
      [170, [100.2, 100.5, 100]],
      [300, [100, 100, 100]],
    ]);
  if (part.motion === 'flap')
    ks.s = K([
      [0, [100, 100, 100]],
      [25, [100, 94, 100]],
      [60, [100, 100, 100]],
      [180, [100, 98, 100]],
      [300, [100, 100, 100]],
    ]);
  if (['float', 'heart', 'train', 'delivery', 'grab'].includes(part.motion)) {
    const amount = { float: -3, heart: -4, train: -1, delivery: -3, grab: -1 }[part.motion];
    ks.p = K([
      [0, [...pivot, 0]],
      [30, [pivot[0], pivot[1] + amount, 0]],
      [60, [...pivot, 0]],
      [170, [pivot[0], pivot[1] + amount / 2, 0]],
      [300, [...pivot, 0]],
    ]);
  }
  if (part.motion === 'streak')
    ks.p = K([
      [0, [...pivot, 0]],
      [30, [pivot[0] + 6, pivot[1], 0]],
      [60, [...pivot, 0]],
      [180, [pivot[0] - 6, pivot[1], 0]],
      [300, [...pivot, 0]],
    ]);
  if (part.motion === 'train')
    ks.p = K([
      [0, [...pivot, 0]],
      [16, [pivot[0] - 14, pivot[1], 0]],
      [60, [...pivot, 0]],
      [170, [pivot[0] - 2, pivot[1], 0]],
      [300, [...pivot, 0]],
    ]);
  return { ...base(id, `${part.name} joint`, parent), ty: 3, ks };
}
function overlap(a, b, hint, radius = 8) {
  const inverse = matrix.inverse(b.imageMatrix);
  let best,
    score = Infinity;
  for (let y = 0; y < a.height; y++)
    for (let x = 0; x < a.width; x++) {
      if (a.distance[y * a.width + x] < radius) continue;
      const world = matrix.point(a.imageMatrix, [x, y]),
        local = matrix.point(inverse, world);
      const bx = Math.round(local[0]),
        by = Math.round(local[1]);
      if (bx < 0 || by < 0 || bx >= b.width || by >= b.height || b.distance[by * b.width + bx] < radius) continue;
      const d = (world[0] - hint[0]) ** 2 + (world[1] - hint[1]) ** 2;
      if (d < score) {
        score = d;
        best = world;
      }
    }
  if (!best || Math.sqrt(score) > 100)
    throw new Error(`No ${radius}px complete overlap for ${a.name}/${b.name} near ${hint}`);
  return best;
}
async function exportScene(scene) {
  const rig = structuredClone(rigs[scene]),
    dir = `${OUT}/${scene}`;
  await mkdir(dir, { recursive: true });
  await mkdir(`${DESIGN}/layouts`, { recursive: true });
  const ordered = [
    ...(rig.behind ?? []),
    ...rig.parts.flatMap(p => (p.name === 'head' ? [p, ...facialParts(p)] : [p])),
    ...(rig.front ?? []),
    ...(rig.effects ?? []),
  ];
  // Torso behind the forearms; the head then hides their complete shoulder roots.
  const bodyAt = ordered.findIndex(part => part.name === 'body');
  const armAt = ordered.findIndex(part => part.name === 'near-flipper' || part.name === 'far-flipper');
  if (bodyAt > armAt && armAt >= 0) {
    const [body] = ordered.splice(bodyAt, 1);
    ordered.splice(armAt, 0, body);
  }
  for (const name of rig.behindTorso ?? []) {
    const at = ordered.findIndex(part => part.name === name);
    const bodyAt = ordered.findIndex(part => part.name === 'body');
    if (at > bodyAt) {
      const [part] = ordered.splice(at, 1);
      ordered.splice(bodyAt, 0, part);
    }
  }
  const prepared = new Map();
  for (const part of [{ name: 'background', box: [0, 0, 960, 640], plate: true }, ...ordered]) {
    const source = `${DESIGN}/generated/${part.source ?? `${scene}-${part.name}`}.png`;
    const width = Math.round(part.box[2] * (part.rasterScale ?? 1)),
      height = Math.round(part.box[3] * (part.rasterScale ?? 1));
    const result = await prepareImage(source, width, height, part);
    const maximumDisplayScale = Math.max(
      ...Object.values(displaySizes).map(device => device.scenes[scene].width / 960),
    );
    const density = Math.min(
      result.stats.sourceBounds.width / (part.box[2] * maximumDisplayScale),
      result.stats.sourceBounds.height / (part.box[3] * maximumDisplayScale),
    );
    if (density < 1) throw new Error(`${source}: generated source is smaller than 2x display (${density})`);
    result.stats.minimumSourceDensityAt2x = density;
    const imageAnchor = part.imageAnchor ? [part.imageAnchor[0] * width, part.imageAnchor[1] * height] : [0, 0];
    const position = part.imageAnchor ? part.pivot : part.box.slice(0, 2);
    const imageScale = [part.box[2] / width, part.box[3] / height];
    const imageMatrix = matrix.multiply(
      matrix.image(position, [imageAnchor[0] * imageScale[0], imageAnchor[1] * imageScale[1]], part.angle),
      [imageScale[0], 0, 0, imageScale[1], 0, 0],
    );
    prepared.set(part.name, {
      ...part,
      width,
      height,
      source,
      ...result,
      imageAnchor,
      imageScale,
      position,
      imageMatrix,
      distance: clearanceField(result.rgba, width, height),
    });
  }
  const body = prepared.get('body'),
    head = prepared.get('head');
  head.pivot = overlap(body, head, head.pivot, 10);
  const joints = [{ name: 'neck', a: 'body', b: 'head', parent: 'body', point: head.pivot, radius: 5 }];
  for (const name of ['near-flipper', 'far-flipper', 'tail']) {
    const part = prepared.get(name),
      parent = prepared.get(part.parent);
    const local = matrix.point(matrix.inverse(parent.imageMatrix), part.pivot);
    part.pivot = matrix.point(parent.imageMatrix, nearestJointPoint(parent, local, 10, 100));
    part.imageAnchor = nearestJointPoint(part, part.imageAnchor, 10, Math.max(part.width, part.height) * 0.3);
    part.position = part.pivot;
    part.imageMatrix = matrix.image(part.position, part.imageAnchor, part.angle);
    if (part.reach) {
      const held = prepared.get(part.reach.part);
      const target = matrix.point(
        held.imageMatrix,
        nearestJointPoint(held, matrix.point(matrix.inverse(held.imageMatrix), part.reach.point), 6, 100),
      );
      const tip = nearestJointPoint(
        part,
        [part.reach.tip[0] * part.width, part.reach.tip[1] * part.height],
        6,
        Math.max(part.width, part.height) * 0.4,
      );
      const sourceVector = [tip[0] - part.imageAnchor[0], tip[1] - part.imageAnchor[1]],
        targetVector = [target[0] - part.pivot[0], target[1] - part.pivot[1]];
      const scale = Math.hypot(...targetVector) / Math.hypot(...sourceVector);
      if (scale < 0.5 || scale > 1.8) throw new Error(`${scene}/${name}: implausible reach scale ${scale}`);
      part.angle =
        ((Math.atan2(targetVector[1], targetVector[0]) - Math.atan2(sourceVector[1], sourceVector[0])) * 180) / Math.PI;
      part.imageScale = [scale, scale];
      part.imageMatrix = matrix.multiply(
        matrix.image(
          part.position,
          part.imageAnchor.map(n => n * scale),
          part.angle,
        ),
        [scale, 0, 0, scale, 0, 0],
      );
      part.stats.minimumSourceDensityAt2x /= scale;
      if (part.stats.minimumSourceDensityAt2x < 1)
        throw new Error(`${scene}/${name}: reach exceeds generated source density`);
      part.solvedReach = { target, tip, scale, angle: part.angle };
    }
    joints.push({
      name: name === 'tail' ? 'tail' : `${name} shoulder`,
      a: part.parent,
      b: name,
      parent: part.parent,
      point: part.pivot,
      radius: 5,
    });
  }
  const assets = [],
    layers = [],
    editable = [],
    layout = [];
  let index = 1;
  const root = index++,
    character = index++;
  layers.push({ ...base(root, 'Static artboard'), ty: 3, ks: transform() });
  const rootKs = transform(rig.center, rig.center);
  if (rig.motion)
    rootKs.p = K([
      [0, [...rig.center, 0]],
      [16, [rig.center[0], rig.center[1] + 3, 0]],
      [32, [rig.center[0], rig.center[1] - (rig.motion === 'leap' ? 6 : 2), 0]],
      [60, [...rig.center, 0]],
      [175, [rig.center[0], rig.center[1] - 1, 0]],
      [300, [...rig.center, 0]],
    ]);
  layers.push({ ...base(character, 'Character root', root), ty: 3, ks: rootKs });
  const controls = new Map([['character', character]]);
  for (const part of ordered) controls.set(part.name, index++);
  for (const part of ordered) {
    const actual = prepared.get(part.name);
    layers.push(control(actual, controls.get(part.name), part.parent ? controls.get(part.parent) : root));
  }
  const addPaint = async (part, forceParent) => {
    const filename = `${part.name}.webp`;
    const rawOptions = { raw: { width: part.width, height: part.height, channels: 4 } };
    const plate = !!part.plate || !!part.staticPlate;
    let encoding = part.facial ? { lossless: true } : { quality: plate ? 72 : 100 };
    let bytes = await sharp(part.rgba, rawOptions)
      .webp({
        ...encoding,
        alphaQuality: 100,
        effort: 5,
      })
      .toBuffer();
    if (!plate && !part.facial) {
      const decoded = await sharp(bytes).ensureAlpha().raw().toBuffer();
      if (referenceFringe(decoded, part.referenceRgba ?? part.rgba).maxColourDelta > 24) {
        encoding = { nearLossless: true, quality: 20 };
        bytes = await sharp(part.rgba, rawOptions)
          .webp({ ...encoding, alphaQuality: 100, effort: 5 })
          .toBuffer();
      }
    }
    const refId = `image-${part.name}`;
    await writeFile(`${dir}/${filename}`, bytes);
    assets.push({ id: refId, w: part.width, h: part.height, u: '', p: filename, e: 0 });
    const ks = transform(part.position, part.imageAnchor, part.angle);
    if (part.imageScale) ks.s = P([part.imageScale[0] * 100, part.imageScale[1] * 100, 100]);
    if (part.opacity) ks.o = part.opacity;
    if (['confirm', 'glint', 'streak'].includes(part.motion))
      ks.o = K([
        [0, 0],
        [18, 0],
        [25, 100],
        [35, 0],
        [60, 0],
        [170, 0],
        [178, 85],
        [190, 0],
        [300, 0],
      ]);
    if (part.motion === 'beam') ks.o = P(25);
    const painted = { ...base(index++, part.name, forceParent ?? controls.get(part.name)), ty: 2, refId, ks };
    let clipDefinition = '',
      clipAttribute = '';
    if (part.clip) {
      const [x0, y0, x1, y1] = part.clip.map((n, i) => n * (i % 2 ? part.height : part.width));
      const vertices = [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ];
      painted.hasMask = true;
      painted.masksProperties = [
        {
          inv: false,
          mode: 'a',
          pt: P({ i: vertices.map(() => [0, 0]), o: vertices.map(() => [0, 0]), v: vertices, c: true }),
          o: P(100),
          x: P(0),
          nm: 'Rear cloth depth',
        },
      ];
      clipDefinition = `<defs><clipPath id="clip-${part.name}" clipPathUnits="userSpaceOnUse"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/></clipPath></defs>`;
      clipAttribute = `clip-path="url(#clip-${part.name})"`;
    }
    layers.push(painted);
    const opacity = ks.o.a ? ks.o.k[0].s[0] / 100 : ks.o.k / 100;
    const png = await sharp(bytes).png().toBuffer();
    const referenceDirectory = `test-results/landing-v5-reference/${scene}`;
    await mkdir(referenceDirectory, { recursive: true });
    const referenceFile = `${referenceDirectory}/${part.name}.png`;
    await sharp(part.referenceRgba ?? part.rgba, { raw: { width: part.width, height: part.height, channels: 4 } })
      .png()
      .toFile(referenceFile);
    editable.push(
      `${clipDefinition}<g id="${part.name}" opacity="${opacity}" transform="matrix(${part.imageMatrix.join(' ')})" ${clipAttribute}><image width="${part.width}" height="${part.height}" href="data:image/png;base64,${png.toString('base64')}"/></g>`,
    );
    layout.push({
      name: part.name,
      file: filename,
      parent: part.parent ?? null,
      anatomy: !!part.anatomy,
      facial: !!part.facial,
      plate,
      translucent: !!part.translucent || ['glint', 'confirm', 'streak'].includes(part.motion),
      referenceFile,
      box: part.box,
      pivot: part.pivot ?? null,
      imageAnchor: part.imageAnchor,
      imageScale: part.imageScale ?? [1, 1],
      ...(part.solvedReach ? { solvedReach: part.solvedReach } : {}),
      imageMatrix: part.imageMatrix,
      source: part.source,
      sourceStats: part.stats,
      encoding,
      ...(part.clip ? { clip: part.clip } : {}),
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  };
  await addPaint(prepared.get('background'), root);
  const effectNames = new Set((rig.effects ?? []).map(part => part.name));
  const frontParts = new Set(rig.frontParts ?? []);
  for (const part of ordered.filter(part => !effectNames.has(part.name) && !frontParts.has(part.name))) {
    await addPaint(prepared.get(part.name));
  }
  if (rig.foreground) {
    const from = prepared.get(rig.foreground.source);
    const whole = await sharp(
      Buffer.from(
        svg(
          `<image width="${from.width}" height="${from.height}" transform="matrix(${from.imageMatrix.join(' ')})" href="data:image/png;base64,${(
            await sharp(from.rgba, { raw: { width: from.width, height: from.height, channels: 4 } })
              .png()
              .toBuffer()
          ).toString('base64')}"/>`,
        ),
      ),
    )
      .ensureAlpha()
      .raw()
      .toBuffer();
    const silhouette = rig.foreground.path
      ? `<path d="${rig.foreground.path}" fill="white"/>`
      : `<polygon points="${rig.foreground.polygon.map(p => p.join(',')).join(' ')}" fill="white"/>`;
    const stencil = await sharp(Buffer.from(svg(silhouette)))
      .ensureAlpha()
      .raw()
      .toBuffer();
    // Only opaque wood in the actual front panels/deck occludes the seal.
    // Diamond openings and the stair entry remain open; this is scenery depth,
    // not an anatomical mask or a rectangular patch across the character.
    const wood = new Uint8Array(960 * 640);
    for (const [x0, y0, width, height] of rig.foreground.woodRegions ?? [])
      for (let y = y0; y < y0 + height; y++)
        for (let x = x0; x < x0 + width; x++) {
          const at = (y * 960 + x) * 4;
          if (whole[at] > 80 && whole[at] > whole[at + 2] + 20 && whole[at + 1] > whole[at + 2] + 10)
            wood[y * 960 + x] = 1;
        }
    for (let y = 0; y < 640; y++)
      for (let x = 0; x < 960; x++) {
        const at = (y * 960 + x) * 4;
        let cover = !!stencil[at + 3];
        if (!cover && rig.foreground.woodRegions)
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx,
                ny = y + dy;
              if (nx >= 0 && nx < 960 && ny >= 0 && ny < 640 && wood[ny * 960 + nx]) cover = true;
            }
        if (!cover) whole[at + 3] = 0;
      }
    const bounds = alphaBounds(whole, 960, 640);
    const rgba = await sharp(whole, { raw: { width: 960, height: 640, channels: 4 } })
      .extract(bounds)
      .raw()
      .toBuffer();
    await addPaint(
      {
        name: 'foreground',
        width: bounds.width,
        height: bounds.height,
        rgba,
        position: [bounds.left, bounds.top],
        imageAnchor: [0, 0],
        imageMatrix: matrix.image([bounds.left, bounds.top]),
        plate: true,
        box: [bounds.left, bounds.top, bounds.width, bounds.height],
        stats: { staticOccluder: true, source: rig.foreground.source },
        source: from.source,
      },
      root,
    );
  }
  for (const part of ordered.filter(part => frontParts.has(part.name) || effectNames.has(part.name)))
    await addPaint(prepared.get(part.name));
  if (process.env.LANDING_DRAFT === '1') {
    await mkdir('test-results', { recursive: true });
    await sharp(Buffer.from(svg(editable.join(''))))
      .png()
      .toFile(`test-results/${scene}-draft.png`);
  }
  const contactPairs = {
    hero: [['far-flipper', 'background']],
    pick: [
      ['far-flipper', 'phone'],
      ['near-flipper', 'phone'],
    ],
    relax: [['head', 'sunglasses']],
    watch: [
      ['near-flipper', 'binoculars'],
      ['far-flipper', 'binoculars'],
    ],
    catch: [['far-flipper', 'ticket']],
    inbox: [
      ['near-flipper', 'ticket'],
      ['far-flipper', 'ticket'],
    ],
    why: [['far-flipper', 'shield']],
  };
  for (const [n, pair] of (contactPairs[scene] ?? []).entries()) {
    const item = rig.contacts[n];
    const point = overlap(prepared.get(pair[0]), prepared.get(pair[1]), item.point, 4);
    joints.push({ ...item, point, a: pair[0], b: pair[1], radius: 1.5 });
  }
  const data = {
    v: '5.13.0',
    fr: 30,
    ip: 0,
    op: 300,
    w: 960,
    h: 640,
    nm: `Generated ${scene}`,
    ddd: 0,
    assets,
    layers: layers.reverse(),
    markers: [
      { tm: 0, cm: 'entrance', dr: 60 },
      { tm: 60, cm: 'idle', dr: 240 },
    ],
    meta: { generatedCompleteLayers: true },
  };
  const json = JSON.stringify(data, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)) + '\n';
  await writeFile(`${dir}/animation.json`, json);
  await writeFile(`${DESIGN}/${scene}.svg`, svg(editable.join('')) + '\n');
  const posterWidths = scene === 'hero' ? [480, 672, 960, 1008, 1200] : [480, 960, 1088];
  for (const width of posterWidths)
    await sharp(Buffer.from(svg(editable.join(''), width, Math.round((width * 2) / 3))))
      .webp(
        width === 672
          ? { quality: 74, alphaQuality: 100, effort: 6 }
          : width === 1008
            ? { quality: 72, alphaQuality: 60, effort: 6 }
            : { quality: 86, alphaQuality: 100, effort: 5 },
      )
      .toFile(`${dir}/poster-${width}.webp`);
  await writeFile(
    `${DESIGN}/layouts/${scene}.json`,
    JSON.stringify(
      {
        scene,
        artboard: [960, 640],
        layers: layout,
        joints,
        inspectionPoints: (rig.inspectionPoints ?? []).map(point => ({
          ...point,
          localPoint: matrix.point(matrix.inverse(prepared.get(point.parent).imageMatrix), point.point),
        })),
      },
      null,
      2,
    ) + '\n',
  );
  const keep = new Set(
    assets.map(a => a.p).concat(['animation.json', ...posterWidths.map(width => 'poster-' + width + '.webp')]),
  );
  for (const file of await readdir(dir)) if (!keep.has(file)) await unlink(`${dir}/${file}`);
  console.log(scene, await measure(scene));
}
async function measure(scene) {
  const dir = `${OUT}/${scene}`,
    raw = await readFile(`${dir}/animation.json`),
    data = JSON.parse(raw);
  if (!data.meta?.generatedCompleteLayers) throw new Error(`${scene}: old cutout export remains`);
  if (data.w !== 960 || data.h !== 640 || data.fr !== 30 || data.ip !== 0 || data.op !== 300)
    throw new Error(`${scene}: invalid timeline`);
  const ids = new Set();
  let images = 0;
  for (const a of data.assets) {
    if (ids.has(a.id) || a.u !== '' || a.e !== 0 || !a.p.match(/^[a-z-]+\.webp$/))
      throw new Error(`${scene}: invalid asset ${a.id}`);
    ids.add(a.id);
    const file = `${dir}/${a.p}`,
      s = await stat(file),
      m = await sharp(file).metadata();
    if (!s.isFile() || !s.size || m.format !== 'webp' || m.width !== a.w || m.height !== a.h)
      throw new Error(`${scene}: invalid sprite ${a.p}`);
    await sharp(file).raw().toBuffer();
    images += s.size;
  }
  for (const layer of data.layers)
    if (layer.ty === 2 && !ids.has(layer.refId)) throw new Error(`${scene}: unresolved image`);
  const total = raw.length + images;
  if (total >= 250000) throw new Error(`${scene}: ${total} exceeds 250KB`);
  return { json: raw.length, gzip: gzipSync(raw).length, images, total, layers: data.layers.length };
}
if (requested !== '--report')
  for (const scene of Object.keys(rigs)) if (!requested || requested === scene) await exportScene(scene);
const sizes = {};
for (const scene of Object.keys(rigs)) {
  try {
    sizes[scene] = await measure(scene);
  } catch (error) {
    if (requested && requested !== '--report') {
      console.log('Remaining scenes have not all been exported.');
      process.exit(0);
    }
    throw error;
  }
}
await writeFile(`${DESIGN}/sizes.json`, JSON.stringify(sizes, null, 2) + '\n');
