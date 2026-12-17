// Reproducible hybrid rigs: shaded raster body parts + traced vector features.
// Usage: bun scripts/brand/build-landing-lottie.mjs [scene|--report]
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, stat, readdir, unlink } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import svgpath from 'svgpath';
import { convertBuffer } from '@visioncortex/vtracer';
import { rigs } from '../../design/landing-lottie/rigs.mjs';
import { effects } from '../../design/landing-lottie/effects.mjs';
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const source = 'public/brand/landing-v3';
const output = 'public/brand/landing-lottie';
const design = 'design/landing-lottie';
const requested = process.argv[2];
if (requested && requested !== '--report' && !Object.hasOwn(rigs, requested))
  throw new Error('Expected a scene name or --report');
const W = 960,
  H = 640,
  END = 300,
  IDLE = 60;
const skinDefs =
  '<defs><linearGradient id="skin" x1="0.2" y1="0" x2="0.8" y2="1"><stop stop-color="#dedde5"/><stop offset="0.52" stop-color="#d1cfda"/><stop offset="0.72" stop-color="#fff5e4"/><stop offset="1" stop-color="#eee1d1"/></linearGradient></defs>';
const svg = content =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${content}</svg>`;
const path = (d, fill = 'white', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const svgBody = markup => markup.replace(/<\?xml[^>]*\?>/g, '').replace(/<\/?svg[^>]*>/g, '');
const prop = k => ({ a: 0, k });
const key = entries => ({
  a: 1,
  k: entries.map(([t, s], n) => ({
    t,
    s: Array.isArray(s) ? s : [s],
    ...(n < entries.length - 1 ? { i: { x: [0.55], y: [1] }, o: { x: [0.22], y: [0] } } : {}),
  })),
});
const color = hex =>
  hex
    .replace('#', '')
    .match(/../g)
    .map(s => parseInt(s, 16) / 255)
    .concat(1);
function shapePaths(d) {
  const parsed = svgpath(d).abs().unshort().unarc();
  const paths = [];
  let shape,
    cursor = [0, 0];
  const add = point => {
    shape.v.push(point);
    shape.i.push([0, 0]);
    shape.o.push([0, 0]);
    cursor = point;
  };
  for (const segment of parsed.segments) {
    const [cmd, ...v] = segment;
    if (cmd === 'M') {
      if (shape) paths.push(shape);
      shape = { v: [], i: [], o: [], c: false };
      add(v);
    } else if (cmd === 'L') add(v);
    else if (cmd === 'H') add([v[0], cursor[1]]);
    else if (cmd === 'V') add([cursor[0], v[0]]);
    else if (cmd === 'C' || cmd === 'Q') {
      const from = cursor;
      const end = cmd === 'C' ? v.slice(4) : v.slice(2);
      const c1 = cmd === 'C' ? v.slice(0, 2) : from.map((x, i) => x + (2 / 3) * (v[i] - x));
      const c2 = cmd === 'C' ? v.slice(2, 4) : end.map((x, i) => x + (2 / 3) * (v[i] - x));
      shape.o[shape.o.length - 1] = c1.map((x, i) => x - from[i]);
      add(end);
      shape.i[shape.i.length - 1] = c2.map((x, i) => x - end[i]);
    } else if (cmd === 'Z') shape.c = true;
    else throw new Error(`Unhandled SVG command ${cmd}`);
  }
  if (shape) paths.push(shape);
  return paths;
}
function vectorShapes(markup) {
  markup = markup.replace(/<(ellipse|circle)\b([^>]+)\/?\s*>/g, (_, tag, attributes) => {
    const a = Object.fromEntries([...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    const x = +a.cx,
      y = +a.cy,
      rx = +(a.rx ?? a.r),
      ry = +(a.ry ?? a.r),
      c = 0.55228475;
    const d = `M${x + rx} ${y}C${x + rx} ${y + ry * c} ${x + rx * c} ${y + ry} ${x} ${y + ry}C${x - rx * c} ${y + ry} ${x - rx} ${y + ry * c} ${x - rx} ${y}C${x - rx} ${y - ry * c} ${x - rx * c} ${y - ry} ${x} ${y - ry}C${x + rx * c} ${y - ry} ${x + rx} ${y - ry * c} ${x + rx} ${y}Z`;
    return `<path d="${d}" ${attributes}/>`;
  });
  const groups = [];
  for (const match of markup.matchAll(/<path\b([^>]+)\/?\s*>/g)) {
    const attrs = Object.fromEntries([...match[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    if (!attrs.d) continue;
    let d = svgpath(attrs.d);
    if (attrs.transform) d = d.transform(attrs.transform);
    const shapes = shapePaths(d.abs().toString());
    groups.push({
      ty: 'gr',
      nm: 'Traced colour',
      it: [
        ...shapes.map(k => ({ ty: 'sh', ks: prop(k) })),
        ...(attrs.stroke
          ? [
              {
                ty: 'st',
                c: prop(color(attrs.stroke)),
                o: prop(100 * +(attrs.opacity ?? 1)),
                w: prop(+(attrs['stroke-width'] ?? 1)),
                lc: 2,
                lj: 2,
              },
            ]
          : []),
        ...(attrs.fill !== 'none'
          ? [{ ty: 'fl', c: prop(color(attrs.fill ?? '#15295a')), o: prop(100 * +(attrs.opacity ?? 1)), r: 2 }]
          : []),
        { ty: 'tr', p: prop([0, 0]), a: prop([0, 0]), s: prop([100, 100]), r: prop(0), o: prop(100) },
      ],
    });
  }
  // SVG paints in document order; Lottie's shape list paints in reverse order.
  return groups.reverse();
}
function transform(anchor, { r = prop(0), p = prop([...anchor, 0]), s = prop([100, 100, 100]), o = prop(100) } = {}) {
  return { a: prop([...anchor, 0]), p, s, r, o };
}
function rotation(action, scene) {
  const tracks = {
    wave: [
      [0, 12],
      [22, -17],
      [36, 8],
      [48, -9],
      [60, 0],
      [94, -16],
      [110, 6],
      [126, -12],
      [144, 0],
      [300, 0],
    ],
    tap: [
      [0, 5],
      [34, 13],
      [45, -2],
      [60, 0],
      [100, 13],
      [110, -1],
      [122, 10],
      [134, 0],
      [300, 0],
    ],
    look: [
      [0, 5],
      [36, -2],
      [60, 0],
      [120, -2.2],
      [205, 2],
      [270, 0],
      [300, 0],
    ],
    head: [
      [0, -3],
      [32, 1.5],
      [60, 0],
      [120, scene === 'relax' ? -0.7 : 1.2],
      [210, -0.7],
      [270, 0],
      [300, 0],
    ],
    tail: [
      [0, -8],
      [25, 5],
      [44, -2],
      [60, 0],
      [140, 2.5],
      [225, -1.5],
      [280, 0],
      [300, 0],
    ],
    scarf: [
      [0, 7],
      [30, -4],
      [47, 2],
      [60, 0],
      [140, -1.5],
      [220, 1],
      [280, 0],
      [300, 0],
    ],
    reach: [
      [0, 14],
      [20, -9],
      [38, 3],
      [60, 0],
      [150, -1.6],
      [250, 0],
      [300, 0],
    ],
    shield: [
      [0, 12],
      [30, -6],
      [46, 2],
      [60, 0],
      [150, -2.5],
      [210, 0],
      [300, 0],
    ],
    hold: [
      [0, -3],
      [35, 2],
      [60, 0],
      [105, 1.3],
      [134, 0],
      [300, 0],
    ],
    rest: [
      [0, 2],
      [40, -1],
      [60, 0],
      [170, 0.7],
      [270, 0],
      [300, 0],
    ],
  };
  return tracks[action] ? key(tracks[action].map(([t, value]) => [t, t === 0 ? 0 : value])) : prop(0);
}
function control(part, scene, id, parent) {
  const { anchor, action } = part;
  const ks = transform(anchor, { r: rotation(action, scene) });
  if (action === 'blink')
    ks.s = key([
      [0, [100, 100, 100]],
      [60, [100, 100, 100]],
      [170, [100, 100, 100]],
      [174, [100, 3, 100]],
      [178, [100, 3, 100]],
      [183, [100, 100, 100]],
      [300, [100, 100, 100]],
    ]);
  if (action === 'breathe')
    ks.s = key([
      [0, [100, 100, 100]],
      [60, [100, 100, 100]],
      [170, [100.2, 101.3, 100]],
      [300, [100, 100, 100]],
    ]);
  const position = (t, x, y) => [t, [anchor[0] + x, anchor[1] + y, 0]];
  if (action === 'arrive')
    ks.p = key([position(0, 0, 0), position(44, 30, 0), position(60, 30, 0), position(300, 30, 0)]);
  if (action === 'delivery')
    ks.p = key([
      position(0, 0, 0),
      position(12, 0, 45),
      position(35, 0, -12),
      position(50, 0, 3),
      position(60, 0, 0),
      position(170, 0, -2),
      position(280, 0, 0),
      position(300, 0, 0),
    ]);
  if (action === 'peek')
    ks.p = key([
      position(0, 0, 0),
      position(12, 0, 40),
      position(33, 0, -9),
      position(50, 0, 2),
      position(60, 0, 0),
      position(170, 0, -2),
      position(280, 0, 0),
      position(300, 0, 0),
    ]);
  if (action === 'leap')
    ks.p = key([
      position(0, 0, 0),
      position(12, -15, 15),
      position(20, -40, 60),
      position(36, 12, -18),
      position(50, -3, 6),
      position(60, 0, 0),
      position(160, 0, -3),
      position(270, 0, 0),
      position(300, 0, 0),
    ]);
  return { ddd: 0, ind: id, ty: 3, nm: `${part.name} joint`, parent, ks, ip: 0, op: END, st: 0 };
}
const baseLayer = (id, name, parent) => ({
  ddd: 0,
  ind: id,
  nm: name,
  cl: `rig-${name.replaceAll(' ', '-')}`,
  ...(parent ? { parent } : {}),
  ip: 0,
  op: END,
  st: 0,
  sr: 1,
  bm: 0,
});

// Reconstruct skin under facial features from its actual surrounding colours.
// Harmonic fill avoids a flat ellipse or a copy of the original eye under a blink.
async function skinUnderFeatures(input, holes) {
  const data = await sharp(input).ensureAlpha().raw().toBuffer();
  const mask = await sharp(
    Buffer.from(svg(holes.map(d => path(d, 'white', 'stroke="white" stroke-width="16"')).join(''))),
  )
    .ensureAlpha()
    .raw()
    .toBuffer();
  const inside = new Uint8Array(W * H),
    points = [];
  for (let n = 0; n < inside.length; n++)
    if (mask[n * 4 + 3] > 0) {
      inside[n] = 1;
      points.push(n);
    }
  const mean = [0, 0, 0];
  let count = 0;
  for (const n of points)
    for (const q of [n - 1, n + 1, n - W, n + W])
      if (q >= 0 && q < inside.length && !inside[q]) {
        for (let c = 0; c < 3; c++) mean[c] += data[q * 4 + c];
        count++;
      }
  const pixels = new Float32Array(data);
  for (const n of points) for (let c = 0; c < 3; c++) pixels[n * 4 + c] = mean[c] / count;
  for (let round = 0; round < 400; round++)
    for (const n of points) {
      if (n < W || n >= W * (H - 1)) continue;
      for (let c = 0; c < 3; c++)
        pixels[n * 4 + c] =
          (pixels[(n - 1) * 4 + c] + pixels[(n + 1) * 4 + c] + pixels[(n - W) * 4 + c] + pixels[(n + W) * 4 + c]) / 4;
    }
  for (const n of points) for (let c = 0; c < 3; c++) data[n * 4 + c] = Math.round(pixels[n * 4 + c]);
  return sharp(data, { raw: { width: W, height: H, channels: 4 } })
    .png()
    .toBuffer();
}

async function makePart(scene, part, all) {
  const base = sharp(`${source}/${scene}-960.webp`);
  let input = await base.png().toBuffer();
  if (part.colorFilter) {
    const pixels = await sharp(input).ensureAlpha().raw().toBuffer();
    for (let n = 0; n < pixels.length; n += 4) {
      const [r, g, b] = pixels.subarray(n, n + 3);
      if (part.colorFilter === 'skin' && r > 160 && g > 90 && b < 180 && r - b > 50) pixels[n + 3] = 0;
    }
    input = await sharp(pixels, { raw: { width: W, height: H, channels: 4 } })
      .png()
      .toBuffer();
  }
  const erase = all
    .filter(
      q =>
        part.eraseNames?.includes(q.name) ||
        (q.parent === part.name &&
          (part.name === 'body' ? /flipper|scarf/.test(q.name) : /^(eye-|mouth|sunglasses)/.test(q.name))),
    )
    .map(q => q.mask);
  if (erase.length && part.name === 'head') input = await skinUnderFeatures(input, erase);
  else if (erase.length)
    input = await sharp(input)
      .composite([{ input: Buffer.from(svg(erase.map(d => path(d)).join(''))), blend: 'dest-out' }])
      .png()
      .toBuffer();
  // Clip the actual part before adding its joint cap. Otherwise a cap would
  // accidentally pick up scenery pixels from the flattened source.
  const expand = part.vector || /^(eye-|mouth)/.test(part.name) ? 'stroke="white" stroke-width="6"' : '';
  input = await sharp(input)
    .composite([{ input: Buffer.from(svg(path(part.mask, 'white', expand))), blend: 'dest-in' }])
    .png()
    .toBuffer();
  const cap = part.cap
    ? `<ellipse cx="${part.cap[0]}" cy="${part.cap[1]}" rx="${part.cap[2]}" ry="${part.cap[3]}" fill="url(#skin)"/>`
    : '';
  let underpaint = part.skin || part.fill ? path(part.mask, part.fill ?? 'url(#skin)') : '';
  if (underpaint || cap)
    input = await sharp(Buffer.from(svg(skinDefs + underpaint + cap)))
      .composite([{ input }])
      .png()
      .toBuffer();
  const silhouette = svg(
    path(part.mask, 'white', expand) +
      (part.cap
        ? `<ellipse cx="${part.cap[0]}" cy="${part.cap[1]}" rx="${part.cap[2]}" ry="${part.cap[3]}" fill="white"/>`
        : ''),
  );
  input = await sharp(input)
    .composite([{ input: Buffer.from(silhouette), blend: 'dest-in' }])
    .png()
    .toBuffer();
  const trimmed = await sharp(input).trim({ threshold: 0 }).png().toBuffer({ resolveWithObject: true });
  const box = {
    x: -trimmed.info.trimOffsetLeft,
    y: -trimmed.info.trimOffsetTop,
    width: trimmed.info.width,
    height: trimmed.info.height,
  };
  return { image: trimmed.data, box };
}
async function measureRig(scene, json) {
  const data = JSON.parse(json);
  if (
    data.w !== W ||
    data.h !== H ||
    data.fr !== 30 ||
    data.ip !== 0 ||
    data.op !== END ||
    !Array.isArray(data.assets) ||
    !Array.isArray(data.layers) ||
    !data.layers.length
  )
    throw new Error(`${scene}: invalid animation structure`);
  const assetIds = new Set();
  let imageBytes = 0;
  for (const asset of data.assets) {
    if (
      typeof asset.id !== 'string' ||
      !asset.id ||
      asset.e !== 0 ||
      assetIds.has(asset.id) ||
      !/^[a-z-]+\.webp$/.test(asset.p) ||
      asset.u !== ''
    )
      throw new Error(`${scene}: invalid image reference ${asset.id}`);
    assetIds.add(asset.id);
    const file = `${output}/${scene}/${asset.p}`;
    const info = await stat(file);
    if (!info.isFile() || !info.size) throw new Error(`Empty or non-file sprite: ${file}`);
    const metadata = await sharp(file).metadata();
    if (metadata.format !== 'webp' || metadata.width !== asset.w || metadata.height !== asset.h)
      throw new Error(`Invalid WebP dimensions: ${file}`);
    await sharp(file).raw().toBuffer(); // decode the payload, not just its header
    imageBytes += info.size;
  }
  for (const layer of data.layers)
    if (layer.ty === 2 && !assetIds.has(layer.refId)) throw new Error(`${scene}: unresolved image layer ${layer.nm}`);
  const total = Buffer.byteLength(json) + imageBytes;
  if (total >= 250_000) throw new Error(`${scene}: ${total} bytes exceeds the 250KB animation budget`);
  return {
    json: Buffer.byteLength(json),
    gzip: gzipSync(json).length,
    images: imageBytes,
    total,
    layers: data.layers.length,
  };
}
function primitives(scene) {
  // New prop shapes use the original illustration's palette and thin navy ink.
  if (scene === 'inbox')
    return {
      behind: '<path d="M170 326L746 339L664 591L229 590Z" fill="#e88879" stroke="#253654" stroke-width="3"/>',
    };
  return {};
}
await mkdir(output, { recursive: true });
const sizes = {};
for (const [scene, rig] of Object.entries(rigs)) {
  if (process.argv[2] && process.argv[2] !== scene) continue;
  const dir = `${output}/${scene}`;
  await mkdir(dir, { recursive: true });
  const layers = [],
    assets = [],
    editable = [],
    embedded = [];
  const rootId = 1;
  const sealId = 2;
  layers.push({ ...baseLayer(rootId, 'Static artboard'), ty: 3, ks: transform(rig.root) });
  layers.push({
    ...baseLayer(sealId, 'Seal rig', rootId),
    ty: 3,
    // Grounded characters greet with their joints; the leap and envelope peek
    // have their own authored translations. Scenery, feet and seats stay put.
    ks: transform(rig.root),
  });
  const controls = Object.fromEntries(rig.parts.map((p, i) => [p.name, i + 3]));
  controls.root = rootId;
  for (const part of rig.parts)
    layers.push(
      control(
        part,
        scene,
        controls[part.name],
        part.parent === 'root' && ['body', 'tail'].includes(part.name) ? sealId : controls[part.parent],
      ),
    );
  let nextId = rig.parts.length + 3;
  const renderedOpacity = new Map();
  for (const part of rig.parts)
    if (part.action === 'wink')
      renderedOpacity.set(
        controls[part.name],
        key([
          [0, 100],
          [60, 100],
          [63, 0],
          [264, 0],
          [266, 100],
          [300, 100],
        ]),
      );
  async function addSVG(name, markup, parent = rootId, ks, posterVisible = true) {
    const shapes = vectorShapes(markup);
    const layerTransform = ks ?? transform([0, 0]);
    if (renderedOpacity.has(parent)) layerTransform.o = renderedOpacity.get(parent);
    layers.push({ ...baseLayer(nextId++, name, parent), ty: 4, ks: layerTransform, shapes });
    editable.push(`<g id="${name}"${posterVisible ? '' : ' opacity="0"'}>${markup}</g>`);
    embedded.push(posterVisible ? markup : '');
  }
  async function addImage(name, data, box, parent = rootId) {
    const file = `${name}.webp`;
    const bytes = await sharp(data)
      .webp({ quality: name === 'background' ? 74 : 88, alphaQuality: 100, effort: 4 })
      .toBuffer();
    await writeFile(`${dir}/${file}`, bytes);
    const id = `${scene}-${name}`;
    assets.push({ id, w: box.width, h: box.height, u: '', p: file, e: 0 });
    layers.push({
      ...baseLayer(nextId++, name, parent),
      ty: 2,
      refId: id,
      ks: transform([0, 0], {
        p: prop([box.x, box.y, 0]),
        ...(renderedOpacity.has(parent) ? { o: renderedOpacity.get(parent) } : {}),
      }),
    });
    const position = `x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"`;
    editable.push(`<g id="${name}"><image href="../../public/brand/landing-lottie/${scene}/${file}" ${position}/></g>`);
    const png = await sharp(bytes).png().toBuffer();
    embedded.push(`<image href="data:image/png;base64,${png.toString('base64')}" ${position}/>`);
  }
  const extra = primitives(scene);
  const sceneEffects = effects(scene);
  async function addEffect(effect) {
    const id = nextId++;
    const ks = transform(effect.anchor);
    for (const property of ['r', 's']) if (effect[property]) ks[property] = key(effect[property]);
    if (effect.p)
      ks.p = key(effect.p.map(([t, delta]) => [t, [effect.anchor[0] + delta[0], effect.anchor[1] + delta[1], 0]]));
    layers.push({ ...baseLayer(id, `${effect.name} control`, controls[effect.parent]), ty: 3, ks });
    if (effect.o) renderedOpacity.set(id, key(effect.o));
    const atRest = entries => {
      const previous = entries.filter(([t]) => t <= IDLE).at(-1);
      const next = entries.find(([t]) => t > IDLE);
      if (!next || previous[0] === IDLE) return previous[1];
      const ratio = (IDLE - previous[0]) / (next[0] - previous[0]);
      return Array.isArray(previous[1])
        ? previous[1].map((n, i) => n + (next[1][i] - n) * ratio)
        : previous[1] + (next[1] - previous[1]) * ratio;
    };
    const opacity = effect.o ? atRest(effect.o) / 100 : 1;
    const visible = opacity > 0;
    await addSVG(effect.name, effect.svg, id, undefined, visible);
    if (visible) {
      const [x, y] = effect.anchor;
      const angle = effect.r ? atRest(effect.r) : 0;
      const scale = effect.s ? atRest(effect.s) : [100, 100];
      const delta = effect.p ? atRest(effect.p) : [0, 0];
      const settled = `<g opacity="${opacity}" transform="translate(${x + delta[0]} ${y + delta[1]}) rotate(${angle}) scale(${scale[0] / 100} ${scale[1] / 100}) translate(${-x} ${-y})">${effect.svg}</g>`;
      embedded[embedded.length - 1] = settled;
      editable[editable.length - 1] = settled.replace('<g ', `<g id="${effect.name}" `);
    }
  }
  if (rig.plate) {
    const platePath = scene === 'catch' ? `${source}/catch-backdrop-960.webp` : `${design}/plates/${rig.plate}.webp`;
    const cleanPlate =
      scene === 'catch'
        ? await readFile(platePath)
        : await sharp(platePath)
            .composite([{ input: `${source}/${scene}-960.webp`, blend: 'dest-in' }])
            .png()
            .toBuffer();
    await addImage('background', cleanPlate, { x: 0, y: 0, width: W, height: H });
  }
  if (extra.behind) await addSVG('envelope-back', extra.behind);
  for (const effect of sceneEffects.filter(e => e.behind)) await addEffect(effect);
  for (const part of rig.parts) {
    if (part.vectorSource) {
      const trace = await readFile(`${design}/${part.vectorSource}`, 'utf8');
      await addSVG(part.name, svgBody(trace), controls[part.name]);
      continue;
    }
    const { image, box } = await makePart(scene, part, rig.parts);
    const parent = controls[part.name];
    if (part.vector) {
      const trace = convertBuffer(image, {
        preset: 'poster',
        maxColors: 24,
        filterSpeckle: 8,
        simplify: 0.6,
        pathPrecision: 1,
        optimize: 0,
      });
      await writeFile(`${design}/${scene}-${part.name}.svg`, trace);
      await addSVG(part.name, svgBody(trace), parent, transform([0, 0], { p: prop([box.x, box.y, 0]) }));
      // The assembled editable/poster SVG uses the same traced coordinates.
      editable[editable.length - 1] =
        `<g id="${part.name}" transform="translate(${box.x} ${box.y})">${svgBody(trace)}</g>`;
      embedded[embedded.length - 1] = editable[editable.length - 1];
    } else await addImage(part.name, image, box, parent);
  }
  for (const effect of sceneEffects.filter(e => !e.behind)) await addEffect(effect);
  for (const part of rig.parts.filter(p => p.action === 'blink')) {
    const [x, y] = part.anchor;
    const width = scene === 'watch' ? 12 : 22;
    await addEffect({
      name: `${part.name}-eyelid`,
      parent: 'head',
      anchor: [x, y],
      svg: `<path d="M${x - width} ${y}Q${x} ${y + 7} ${x + width} ${y}" fill="none" stroke="#15295a" stroke-width="3"/>`,
      o: [
        [0, 0],
        [170, 0],
        [174, 100],
        [178, 100],
        [183, 0],
        [300, 0],
      ],
    });
  }
  // Lottie paints top layers first. Preserve authored bottom-to-top paint order.
  const data = {
    v: '5.13.0',
    fr: 30,
    ip: 0,
    op: END,
    w: W,
    h: H,
    nm: `SnatcherSeal ${scene}`,
    ddd: 0,
    assets,
    layers: layers.reverse(),
    markers: [
      { tm: 0, cm: 'entrance', dr: IDLE },
      { tm: IDLE, cm: 'idle', dr: END - IDLE },
    ],
  };
  const json =
    JSON.stringify(data, (_, value) => (typeof value === 'number' ? Math.round(value * 1000) / 1000 : value)) + '\n';
  await writeFile(`${dir}/animation.json`, json);
  await writeFile(`${design}/${scene}.svg`, svg(editable.join('')));
  const poster = Buffer.from(svg(embedded.join('')));
  for (const width of [480, 960])
    await sharp(poster)
      .resize(width)
      .webp({ quality: 84, alphaQuality: 100, effort: 4 })
      .toFile(`${dir}/poster-${width}.webp`);
  const served = new Set(assets.map(asset => asset.p).concat(['poster-480.webp', 'poster-960.webp']));
  for (const file of await readdir(dir))
    if (file.endsWith('.webp') && !served.has(file)) await unlink(`${dir}/${file}`);
  sizes[scene] = await measureRig(scene, json);
  console.log(scene, sizes[scene]);
}
// A selective rebuild still refreshes the single complete size report.
for (const scene of Object.keys(rigs))
  if (!sizes[scene]) {
    try {
      const json = await readFile(`${output}/${scene}/animation.json`, 'utf8');
      sizes[scene] = await measureRig(scene, json);
    } catch (error) {
      throw new Error(`Cannot report ${output}/${scene}/animation.json and its sprites`, { cause: error });
    }
  }
await writeFile(
  `${design}/sizes.json`,
  JSON.stringify(Object.fromEntries(Object.keys(rigs).map(name => [name, sizes[name]])), null, 2) + '\n',
);
