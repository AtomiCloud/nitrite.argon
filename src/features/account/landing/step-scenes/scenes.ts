/**
 * Animated "How it works" scenes, built ONLY from the owner's step art
 * (public/brand/step{n}-*.webp): no new illustration. Each scene is the art as
 * a base layer plus
 *  - parts:  slices of the same image (clip-path) that move on their own
 *            (a head that bobs, a bell that rings, a check that pops),
 *  - lids:   fur-coloured eyelids so the seal blinks (like <Mascot>),
 *  - fx:     light overlays (ripples, radar sweeps, steam, sparkles, beams).
 *
 * Every coordinate is a percentage of the art's own box (x of width, y of
 * height), measured on the 960px exports. All motion is transform/opacity
 * (see ./step-scenes.css); with reduced motion nothing moves and every overlay
 * is invisible, so the scene looks exactly like the still art.
 */

export type StepNo = 1 | 2 | 3 | 4 | 5;
/** [x, y] in % of the art box */
export type Pt = readonly [number, number];
/** a box in % of the art box */
export type Box = { x: number; y: number; w: number; h: number };

export type Clip =
  | { kind: 'poly'; pts: readonly Pt[] }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number };

export type Part = {
  name: string;
  clip: Clip;
  /** transform-origin, in % of the art box */
  origin: Pt;
  /**
   * cut this region out of the base layer, so moving it never shows a ghost of
   * the original: `true` = the clip itself, or a smaller shape (only where the
   * art behind it is empty, so the cut never shows)
   */
  hole?: boolean | Clip;
  /** draw this slice lighter (mix-blend), for flashes; it only fades, never moves */
  flash?: boolean;
  /** eyelids that move with this part */
  lids?: readonly Box[];
};

export type FxKind =
  | 'glow'
  | 'ripple'
  | 'sweep'
  | 'shine'
  | 'steam'
  | 'sparkle'
  | 'bubble'
  | 'rings'
  | 'beam'
  | 'speed'
  | 'chime';

export type Fx = {
  kind: FxKind;
  name: string;
  box: Box;
  /** degrees; for overlays that sit on tilted art (a pill on a tilted phone) */
  rotate?: number;
  /** animation delay in seconds (staggers sparkles, bubbles, LEDs) */
  delay?: number;
  tone?: 'sky' | 'catch' | 'success' | 'white';
};

export type Scene = {
  step: StepNo;
  /** intrinsic size of step{n}-960.webp */
  dims: readonly [number, number];
  parts: readonly Part[];
  /** eyelids on the base layer (when the face does not move) */
  lids: readonly Box[];
  fx: readonly Fx[];
};

const rect = (x1: number, y1: number, x2: number, y2: number): Clip => ({
  kind: 'poly',
  pts: [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ],
});

/** A square-looking box of `w`% width centred on (cx, cy), corrected for the art's aspect ratio. */
export function squareBox(cx: number, cy: number, w: number, dims: readonly [number, number]): Box {
  const h = (w * dims[0]) / dims[1];
  return { x: round(cx - w / 2), y: round(cy - h / 2), w, h: round(h) };
}

const round = (n: number) => Math.round(n * 100) / 100;

const D1 = [960, 826] as const;
const D2 = [960, 796] as const;
const D3 = [960, 933] as const;
const D4 = [960, 724] as const;
const D5 = [960, 885] as const;

/** Step 1, "Pick your train": the seal leans in and taps 12:00, the slot lights up, Confirm gets pressed. */
const step1: Scene = {
  step: 1,
  dims: D1,
  parts: [
    {
      name: 'head',
      clip: rect(54.5, 15, 97, 50),
      origin: [76, 50],
      lids: [
        { x: 59.8, y: 34.3, w: 7.8, h: 9.8 },
        { x: 76.6, y: 36.7, w: 7.3, h: 10.4 },
      ],
    },
    { name: 'slot', clip: rect(41.6, 49.4, 51.4, 54.6), origin: [46.5, 52] },
    { name: 'confirm', clip: rect(39.3, 65.8, 55.7, 72.3), origin: [47.5, 69] },
  ],
  lids: [],
  fx: [
    { kind: 'glow', name: 'beacon', box: squareBox(12.5, 2.2, 8, D1), tone: 'sky' },
    { kind: 'ripple', name: 'tap', box: squareBox(52.6, 52.2, 9, D1), tone: 'catch' },
    { kind: 'shine', name: 'confirm-shine', box: { x: 39.7, y: 66.3, w: 15.6, h: 5.6 } },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(53.6, 21.2, 3.4, D1), tone: 'white' },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(18.3, 26.4, 3, D1), tone: 'white', delay: 1.3 },
    { kind: 'glow', name: 'led', box: squareBox(69.1, 88, 2.6, D1), tone: 'sky' },
    { kind: 'glow', name: 'led', box: squareBox(70.9, 87.5, 2.6, D1), tone: 'sky', delay: 0.25 },
    { kind: 'glow', name: 'led', box: squareBox(72.7, 87.2, 2.6, D1), tone: 'sky', delay: 0.5 },
    { kind: 'glow', name: 'led', box: squareBox(74.6, 86.8, 2.6, D1), tone: 'sky', delay: 0.75 },
  ],
};

/** Step 2, "Put your feet up": the seal breathes and sips while the radar sweeps and seats check in. */
const step2: Scene = {
  step: 2,
  dims: D2,
  parts: [
    {
      name: 'head',
      clip: rect(58, 24, 93, 55.5),
      origin: [75, 55.5],
      lids: [
        { x: 62.9, y: 37.7, w: 6.6, h: 9.4 },
        { x: 76.3, y: 41.4, w: 7.3, h: 9.4 },
      ],
    },
  ],
  lids: [],
  fx: [
    { kind: 'sweep', name: 'radar', box: squareBox(22.6, 44.6, 20.2, D2), tone: 'sky' },
    { kind: 'ripple', name: 'check', box: squareBox(50, 33.9, 4.6, D2), tone: 'success' },
    { kind: 'ripple', name: 'check', box: squareBox(50.7, 43.2, 4.6, D2), tone: 'success', delay: 0.5 },
    { kind: 'ripple', name: 'check', box: squareBox(51.4, 52.5, 4.6, D2), tone: 'success', delay: 1 },
    { kind: 'steam', name: 'steam', box: { x: 52.5, y: 30, w: 9, h: 25 } },
    { kind: 'glow', name: 'beacon', box: squareBox(13.3, 1.8, 8, D2), tone: 'sky' },
    { kind: 'glow', name: 'monitor', box: squareBox(18.2, 60, 2.8, D2), tone: 'success' },
    { kind: 'glow', name: 'led', box: squareBox(29.5, 84.3, 2.4, D2), tone: 'sky' },
    { kind: 'glow', name: 'led', box: squareBox(31.1, 84.1, 2.4, D2), tone: 'sky', delay: 0.3 },
    { kind: 'glow', name: 'led', box: squareBox(32.7, 83.9, 2.4, D2), tone: 'sky', delay: 0.6 },
  ],
};

/** Step 3, "We keep watch": the scanner sweeps, a beam runs to the portal, rings pulse, a new ticket pops. */
const step3: Scene = {
  step: 3,
  dims: D3,
  parts: [
    { name: 'tail', clip: rect(15.5, 19, 31.5, 30.5), origin: [29, 31], hole: true },
    {
      name: 'tag',
      clip: {
        kind: 'poly',
        pts: [
          [76.6, 58.2],
          [95.8, 62.3],
          [94.8, 68.5],
          [75.7, 64.3],
        ],
      },
      origin: [85.5, 63.3],
    },
  ],
  lids: [
    { x: 44.9, y: 38.9, w: 7.8, h: 9 },
    { x: 60.8, y: 42, w: 6.9, h: 8.5 },
  ],
  fx: [
    { kind: 'sweep', name: 'scan', box: squareBox(20, 84.4, 12.5, D3), tone: 'sky' },
    { kind: 'beam', name: 'beam', box: { x: 27, y: 76.6, w: 26, h: 4.4 }, tone: 'sky' },
    { kind: 'rings', name: 'portal', box: { x: 46.5, y: 75.5, w: 51, h: 18.5 }, tone: 'sky' },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(92.3, 53.2, 4, D3), tone: 'white' },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(89.3, 70.9, 3.4, D3), tone: 'white', delay: 0.9 },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(79.8, 55.3, 3, D3), tone: 'white', delay: 1.7 },
    { kind: 'bubble', name: 'bubble', box: squareBox(36.4, 26.6, 1.8, D3), tone: 'sky' },
    { kind: 'bubble', name: 'bubble', box: squareBox(77.2, 47, 2.2, D3), tone: 'sky', delay: 1.1 },
    { kind: 'bubble', name: 'bubble', box: squareBox(73.5, 44.3, 1.4, D3), tone: 'sky', delay: 2.2 },
    { kind: 'glow', name: 'beacon', box: squareBox(13, 1.8, 7, D3), tone: 'sky' },
    { kind: 'glow', name: 'beacon', box: squareBox(10.4, 62.5, 7, D3), tone: 'sky', delay: 0.6 },
  ],
};

/** Step 4, "Snatched!": the seal surges in, the bolt flashes, Booked pops, the shield locks. */
const step4: Scene = {
  step: 4,
  dims: D4,
  parts: [
    {
      name: 'seal',
      clip: {
        kind: 'poly',
        pts: [
          [49, 25.5],
          [52.6, 31.5],
          [54.5, 40],
          [55.1, 50],
          [54, 57],
          [56.8, 63],
          [56.4, 70.5],
          [50, 74.8],
          [40, 78.5],
          [30, 82],
          [18, 84],
          [11, 80],
          [9.5, 66],
          [10, 54],
          [17, 46.5],
          [26.8, 41.5],
          [28, 35],
          [31, 30],
          [36, 26.2],
          [42, 24.5],
        ],
      },
      origin: [55, 60],
      lids: [
        { x: 34.7, y: 41.6, w: 7, h: 8.9 },
        { x: 48.9, y: 44.1, w: 5, h: 8.2 },
      ],
    },
    {
      name: 'bolt',
      flash: true,
      clip: {
        kind: 'poly',
        pts: [
          [57, 76],
          [44.5, 81.5],
          [47.5, 85],
          [30, 89.5],
          [15.5, 93.5],
          [31, 93.5],
          [27.5, 98],
          [48.5, 89.5],
          [45.5, 86],
          [55, 80.5],
        ],
      },
      origin: [36, 87],
    },
    { name: 'check', clip: { kind: 'ellipse', cx: 72.6, cy: 32, rx: 4.6, ry: 6.1 }, origin: [72.6, 32] },
    {
      name: 'shield',
      clip: {
        kind: 'poly',
        pts: [
          [89.6, 71.2],
          [98.8, 76.4],
          [97.8, 90],
          [90, 98.5],
          [82.2, 90],
          [81.4, 76.4],
        ],
      },
      origin: [90, 85],
    },
  ],
  lids: [],
  fx: [
    { kind: 'speed', name: 'speed', box: { x: -3, y: 46, w: 15, h: 26 }, tone: 'white' },
    { kind: 'ripple', name: 'booked', box: squareBox(72.6, 32, 14, D4), tone: 'success' },
    { kind: 'glow', name: 'beacon', box: squareBox(63.8, 1.7, 7, D4), tone: 'sky' },
    { kind: 'glow', name: 'slotlight', box: squareBox(67.7, 70.7, 7, D4), tone: 'sky', delay: 0.4 },
    { kind: 'glow', name: 'redline', box: squareBox(29, 21.5, 6, D4), tone: 'catch' },
  ],
};

/** Step 5, "Ticket in your inbox": the bell rings, the badge pops, the chat types, the email lands. */
const dot = (cx: number): Clip => ({ kind: 'ellipse', cx, cy: 58.6, rx: 1.15, ry: 1.3 });
const step5: Scene = {
  step: 5,
  dims: D5,
  parts: [
    {
      name: 'bell',
      // only the open-air left half is cut out: the right half sits on the phone frame
      hole: {
        kind: 'poly',
        pts: [
          [10.2, 34.6],
          [11.4, 35.2],
          [11.4, 52],
          [9, 52.2],
          [4.6, 51.4],
          [3.4, 48.2],
          [6.1, 43],
          [6.9, 37.4],
        ],
      },
      clip: {
        kind: 'poly',
        pts: [
          [10.2, 34.6],
          [13.9, 36.6],
          [15.3, 42],
          [17, 47.3],
          [16.4, 50.5],
          [9, 52.2],
          [4.6, 51.4],
          [3.4, 48.2],
          [6.1, 43],
          [6.9, 37.4],
        ],
      },
      origin: [10.3, 36],
    },
    { name: 'badge', clip: { kind: 'ellipse', cx: 17.3, cy: 39, rx: 2.5, ry: 2.7 }, origin: [17.3, 39] },
    { name: 'dot1', clip: dot(8.5), origin: [8.5, 58.6] },
    { name: 'dot2', clip: dot(10.8), origin: [10.8, 58.6] },
    { name: 'dot3', clip: dot(13.2), origin: [13.2, 58.6] },
    { name: 'check', clip: { kind: 'ellipse', cx: 34.5, cy: 43.4, rx: 4.3, ry: 4.6 }, origin: [34.5, 43.4] },
    { name: 'mail', clip: rect(23.4, 66.4, 30.8, 75.9), origin: [27, 72] },
    { name: 'sent', clip: { kind: 'ellipse', cx: 49.9, cy: 69.2, rx: 1.8, ry: 1.95 }, origin: [49.9, 69.2] },
    {
      name: 'head',
      clip: rect(54.5, 22, 96, 55),
      origin: [76, 55],
      lids: [
        { x: 60.1, y: 38.2, w: 6.7, h: 9.9 },
        { x: 76.6, y: 41.2, w: 7.2, h: 9.4 },
      ],
    },
  ],
  lids: [],
  fx: [
    { kind: 'chime', name: 'chime', box: { x: -3, y: 25, w: 12, h: 28 }, tone: 'sky' },
    { kind: 'shine', name: 'confirmed-shine', box: { x: 25.9, y: 78.4, w: 26.4, h: 8.2 }, rotate: -2.6 },
    { kind: 'glow', name: 'beacon', box: squareBox(19.5, 2, 8, D5), tone: 'sky' },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(41.5, 28.8, 3.4, D5), tone: 'white' },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(42.7, 40.5, 2.6, D5), tone: 'white', delay: 0.8 },
    { kind: 'sparkle', name: 'twinkle', box: squareBox(25.7, 45.6, 2.6, D5), tone: 'white', delay: 1.6 },
  ],
};

export const scenes: Record<StepNo, Scene> = { 1: step1, 2: step2, 3: step3, 4: step4, 5: step5 };

/** CSS clip-path for a part, in the art box's own % coordinates. */
export function clipPath(clip: Clip): string {
  if (clip.kind === 'ellipse') return `ellipse(${clip.rx}% ${clip.ry}% at ${clip.cx}% ${clip.cy}%)`;
  return `polygon(${clip.pts.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
}

/** How much smaller a hole is than its slice, so the two anti-aliased edges never leave a hairline seam. */
const HOLE_SHRINK = 0.97;

/** The clip shape shrunk towards its centre by `k`. */
export function shrinkClip(clip: Clip, k = HOLE_SHRINK): Clip {
  if (clip.kind === 'ellipse') return { ...clip, rx: round(clip.rx * k), ry: round(clip.ry * k) };
  const cx = clip.pts.reduce((s, p) => s + p[0], 0) / clip.pts.length;
  const cy = clip.pts.reduce((s, p) => s + p[1], 0) / clip.pts.length;
  return { kind: 'poly', pts: clip.pts.map(([x, y]) => [round(cx + (x - cx) * k), round(cy + (y - cy) * k)] as const) };
}

/** SVG path (viewBox 0 0 100 100) of a clip shape, for punching holes in the base layer. */
function holePath(clip: Clip): string {
  if (clip.kind === 'ellipse') {
    const { cx, cy, rx, ry } = clip;
    return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  }
  return `M${clip.pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`;
}

/** The region a part cuts out of the base layer: its own clip, a custom shape, or none. */
export function holeShape(part: Part): Clip | undefined {
  if (!part.hole) return undefined;
  return part.hole === true ? part.clip : part.hole;
}

/**
 * CSS mask for the base layer: everything, minus the parts marked `hole`
 * (even-odd fill). Undefined when the scene has no holes.
 */
export function baseMask(scene: Scene): string | undefined {
  const holes = scene.parts.filter(p => p.hole);
  if (holes.length === 0) return undefined;
  const d = ['M0 0H100V100H0Z', ...holes.map(p => holePath(shrinkClip(holeShape(p)!)))].join('');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path fill-rule='evenodd' d='${d}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Every point and box a scene uses, for bounds checks. */
export function scenePoints(scene: Scene): Pt[] {
  const pts: Pt[] = [];
  for (const p of scene.parts) {
    pts.push(p.origin);
    const hole = holeShape(p);
    if (hole && hole !== p.clip && hole.kind === 'poly') pts.push(...hole.pts);
    if (p.clip.kind === 'poly') pts.push(...p.clip.pts);
    else pts.push([p.clip.cx - p.clip.rx, p.clip.cy - p.clip.ry], [p.clip.cx + p.clip.rx, p.clip.cy + p.clip.ry]);
    for (const l of p.lids ?? []) pts.push([l.x, l.y], [l.x + l.w, l.y + l.h]);
  }
  for (const l of scene.lids) pts.push([l.x, l.y], [l.x + l.w, l.y + l.h]);
  return pts;
}
