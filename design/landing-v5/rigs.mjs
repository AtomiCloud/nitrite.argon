// Every painted moving layer below comes from its own generated complete image.
// Coordinates are in a 960 x 640 artboard; no anatomy is extracted from a poster.
const image = (name, box, parent, options = {}) => ({ name, box, parent, ...options });
const limb = (name, shoulder, size, angle, parent = 'body', options = {}) =>
  image(name, [shoulder[0], shoulder[1], ...size], parent, {
    pivot: shoulder,
    imageAnchor: name === 'near-flipper' ? [0.18, 0.82] : [0.78, 0.22],
    angle,
    anatomy: true,
    motion: name === 'near-flipper' ? 'gesture' : 'follow',
    ...options,
  });
const tail = (root, size, angle = 0, options = {}) =>
  image('tail', [root[0], root[1], ...size], 'body', {
    pivot: root,
    imageAnchor: [0.82, 0.2],
    angle,
    anatomy: true,
    motion: 'tail',
    ...options,
  });
const torso = (box, pivot, motion = 'breathe', options = {}) =>
  image('body', box, 'character', { pivot, anatomy: true, motion, ...options });
const head = (box, pivot, face = {}, options = {}) =>
  image('head', box, 'body', { pivot, anatomy: true, motion: 'nod', face, ...options });
const prop = (name, box, parent, pivot, motion = 'hold', more = {}) =>
  image(name, box, parent, { pivot, motion, ...more });
const faceLayers = [
  'head',
  'eye-left',
  'eye-left-half',
  'eye-left-eyelid',
  'eye-right',
  'eye-right-half',
  'eye-right-eyelid',
  'mouth',
];

export const rigs = {
  hero: {
    behindTorso: ['near-flipper'],
    center: [430, 350],
    parts: [
      tail([450, 450], [120, 105]),
      limb('far-flipper', [505, 330], [100, 90], 0, 'body', { motion: 'rest', imageAnchor: [0.82, 0.18] }),
      limb('near-flipper', [420, 395], [110, 170], -75, 'body', { motion: 'wave' }),
      torso([340, 285, 230, 265], [430, 350], 'still'),
      head([330, 165, 215, 195], [435, 345]),
    ],
    frontParts: [
      'far-flipper',
      'head',
      'eye-left',
      'eye-left-half',
      'eye-left-eyelid',
      'eye-right',
      'eye-right-half',
      'eye-right-eyelid',
      'mouth',
    ],
    foreground: {
      source: 'background',
      polygon: [
        [0, 375],
        [570, 395],
        [960, 395],
        [960, 640],
        [0, 640],
      ],
    },
    effects: [
      prop('rail-streak', [330, 594, 70, 3], null, [365, 595.5], 'streak', { imageAnchor: [0.5, 0.5], angle: -8.5 }),
      prop('sparkle', [775, 180, 25, 25], null, [788, 193], 'glint', { source: 'common-sparkle' }),
    ],
    contacts: [{ name: 'window rest', parent: 'background', point: [420, 414], radius: 3 }],
  },
  pick: {
    behindTorso: ['near-flipper', 'far-flipper'],
    frontParts: [...faceLayers],
    center: [450, 410],
    behind: [
      prop('train', [24, 335, 165, 110], null, [106, 390], 'train'),
      prop('phone', [580, 350, 90, 130], 'far-flipper', [620, 425]),
    ],
    parts: [
      tail([380, 460], [130, 125], 20),
      limb('far-flipper', [530, 430], [75, 120], -90),
      limb('near-flipper', [520, 390], [75, 110], 59, 'body', { motion: 'tap' }),
      torso([365, 315, 185, 245], [450, 410]),
      head([310, 115, 285, 280], [455, 350]),
    ],
    effects: [prop('sparkle', [631, 333, 28, 28], 'phone', [645, 347], 'confirm', { source: 'common-sparkle' })],
    contacts: [
      { name: 'phone grip', parent: 'far-flipper', point: [610, 475], radius: 4 },
      { name: 'phone tap', parent: 'near-flipper', point: [610, 395], radius: 3 },
    ],
  },
  relax: {
    inspectionPoints: [{ name: 'tail exit', track: 'tail', parent: 'body', point: [701, 412] }],
    behindTorso: ['far-flipper'],
    center: [480, 405],
    parts: [
      tail([650, 412], [155, 100], 0, { imageAnchor: [0.15, 0.75], motion: 'hold' }),
      limb('far-flipper', [480, 403], [95, 55], -40),
      limb('near-flipper', [420, 385], [100, 100], 68, 'body', { motion: 'rest' }),
      torso([315, 330, 390, 155], [480, 405], 'breathe', { resampleKernel: 'linear' }),
      head([180, 180, 305, 265], [390, 365], { mouth: 'smile', coveredEyes: true }, { resampleKernel: 'linear' }),
      prop('sunglasses', [200, 225, 260, 120], 'head', [330, 285], 'hold', { imageAnchor: [0.5, 0.5], angle: 12 }),
    ],
    effects: [prop('sparkle', [333, 261, 22, 22], 'sunglasses', [344, 272], 'glint', { source: 'common-sparkle' })],
    contacts: [{ name: 'glasses bridge', parent: 'head', point: [334, 300], radius: 3 }],
  },
  watch: {
    frontParts: ['scarf', 'near-flipper', ...faceLayers, 'binoculars'],
    center: [595, 375],
    behind: [prop('scarf-back', [535, 335, 240, 50], 'head', [595, 350], 'cloth', { clip: [0, 0, 0.5, 1] })],
    parts: [
      tail([640, 430], [120, 90], -120),
      limb('far-flipper', [595, 355], [100, 200], 70, 'body', {
        motion: 'sweep',
        reach: { part: 'binoculars', point: [430, 330], tip: [0.15, 0.84] },
      }),
      limb('near-flipper', [605, 350], [65, 190], -90, 'body', {
        motion: 'sweep',
        reach: { part: 'binoculars', point: [485, 310], tip: [0.85, 0.12] },
      }),
      torso([520, 310, 170, 190], [595, 375]),
      head([510, 165, 205, 200], [605, 340], {
        left: [0.12, 0.36, 0.22, 0.31],
        right: false,
        mouthBox: [0.02, 0.61, 0.25, 0.22],
      }),
      prop('scarf', [535, 315, 250, 65], 'head', [600, 340], 'cloth'),
      prop('beam', [281, 220, 150, 50], null, [178, 315], 'beam', {
        translucent: true,
        imageAnchor: [0.99, 0.5],
        angle: 145,
      }),
      prop('binoculars', [310, 215, 245, 125], 'near-flipper', [513, 280], 'still'),
    ],
    foreground: {
      source: 'background',
      woodRegions: [
        [378, 430, 265, 90],
        [778, 405, 100, 125],
        [378, 500, 500, 55],
      ],
      polygon: [
        [480, 409],
        [640, 413],
        [648, 418],
        [648, 432],
        [642, 437],
        [482, 434],
      ],
    },
    contacts: [
      { name: 'optics grip', parent: 'near-flipper', point: [485, 315], radius: 3 },
      { name: 'far optics grip', parent: 'far-flipper', point: [430, 330], radius: 3 },
    ],
  },
  catch: {
    inspectionPoints: [
      { name: 'rear shoulder exit', track: 'near-flipper shoulder', parent: 'body', point: [280, 400] },
    ],
    behindTorso: ['near-flipper'],
    frontParts: ['far-flipper', ...faceLayers],
    center: [440, 360],
    motion: 'leap',
    parts: [
      tail([245, 416], [175, 150]),
      limb('far-flipper', [535, 340], [120, 260], -145, 'body', { motion: 'reach' }),
      limb('near-flipper', [380, 397], [90, 150], -125),
      torso([230, 300, 340, 200], [440, 360], 'breathe', { resampleKernel: 'linear' }),
      head([355, 125, 305, 280], [492, 350], { mouthScale: 1.12 }),
      prop('ticket', [700, 230, 135, 68], 'far-flipper', [710, 280], 'hold'),
    ],
    effects: [prop('sparkle', [745, 155, 30, 30], 'ticket', [760, 170], 'confirm', { source: 'common-sparkle' })],
    contacts: [{ name: 'ticket grip', parent: 'far-flipper', point: [705, 280], radius: 3 }],
  },
  inbox: {
    center: [480, 390],
    motion: 'peek',
    behind: [
      prop('envelope-back', [165, 203, 630, 385], null, [480, 400], 'still', { staticPlate: true }),
      prop('envelope-flap', [180, 120, 600, 280], null, [480, 400], 'flap', {
        imageAnchor: [0.5, 1],
        rasterScale: 0.85,
      }),
    ],
    parts: [
      tail([510, 488], [120, 100]),
      torso([355, 310, 255, 245], [480, 390], 'still'),
      head([280, 20, 380, 340], [480, 335], { mouthScale: 1.1 }),
      prop('ticket', [285, 340, 390, 170], 'body', [480, 420], 'still'),
      limb('near-flipper', [350, 470], [100, 170], -30, 'body', { motion: 'hold', imageAnchor: [0.3, 0.9] }),
      limb('far-flipper', [625, 470], [100, 170], 30, 'body', { motion: 'hold', imageAnchor: [0.55, 0.94] }),
    ],
    front: [prop('envelope-front', [170, 450, 620, 170], null, [480, 510], 'still', { staticPlate: true })],
    effects: [
      prop('confetti-mint', [210, 140, 34, 68], null, [227, 174], 'float'),
      prop('confetti-gold', [720, 154, 25, 50], null, [733, 179], 'float'),
      prop('confetti-coral', [750, 280, 25, 32], null, [763, 296], 'float'),
    ],
    contacts: [
      { name: 'left paper grip', parent: 'body', point: [345, 350], radius: 3 },
      { name: 'right paper grip', parent: 'body', point: [615, 350], radius: 3 },
    ],
  },
  why: {
    behindTorso: ['near-flipper', 'far-flipper'],
    center: [500, 400],
    parts: [
      tail([510, 495], [220, 90], 0, { imageAnchor: [0.5, 0.15] }),
      limb('far-flipper', [440, 380], [100, 145], 90, 'body', { motion: 'shield' }),
      limb('near-flipper', [585, 360], [80, 100], 65, 'body', { motion: 'rest' }),
      torso([410, 285, 205, 255], [515, 400]),
      head([440, 105, 260, 245], [560, 310], { wink: true }),
      prop('shield', [220, 140, 215, 255], 'far-flipper', [390, 294], 'shield'),
      prop('ticket', [190, 236, 90, 48], null, [235, 260], 'float'),
    ],
    effects: [prop('sparkle', [282, 170, 26, 26], 'shield', [295, 183], 'glint', { source: 'common-sparkle' })],
    contacts: [{ name: 'shield grip', parent: 'far-flipper', point: [402, 315], radius: 3 }],
  },
  cta: {
    behindTorso: ['far-flipper'],
    frontParts: ['near-flipper', ...faceLayers, 'scarf'],
    center: [515, 382],
    behind: [
      prop('suitcase', [95, 140, 760, 450], null, [475, 440], 'still', { staticPlate: true }),
      prop('scarf-back', [375, 350, 260, 40], 'head', [550, 365], 'cloth', { clip: [0.45, 0, 1, 1] }),
    ],
    parts: [
      tail([450, 440], [100, 80]),
      limb('far-flipper', [640, 360], [150, 300], 0, 'body', { motion: 'wave', imageAnchor: [0.18, 0.82] }),
      limb('near-flipper', [500, 345], [100, 70], 150, 'body', { motion: 'rest' }),
      torso([375, 320, 285, 175], [515, 382]),
      head([395, 85, 290, 280], [540, 305]),
      prop('scarf', [260, 310, 365, 90], 'head', [551, 350], 'cloth'),
    ],
    foreground: {
      source: 'suitcase',
      path: 'M0 382 L246 383 C310 408 450 414 550 409 C690 410 805 403 848 385 L960 385 L960 640 L0 640 Z',
      polygon: [
        [0, 433],
        [960, 433],
        [960, 640],
        [0, 640],
      ],
    },
    effects: [prop('heart', [736, 210, 46, 44], null, [759, 232], 'heart')],
  },
};

// All curves begin and end in the settled pose. Entrance excursions are small;
// the subsequent 60..300 loop meets the very same pose at both endpoints.
export const rotations = {
  beam: [
    [0, 0],
    [60, 0],
    [160, 3],
    [300, 0],
  ],
  still: [
    [0, 0],
    [300, 0],
  ],
  breathe: [
    [0, 0],
    [60, 0],
    [170, 0.25],
    [300, 0],
  ],
  nod: [
    [0, 0],
    [25, -1],
    [60, 0],
    [160, 0.8],
    [240, -0.4],
    [300, 0],
  ],
  gesture: [
    [0, 0],
    [25, -2],
    [60, 0],
    [160, 1.1],
    [240, -0.7],
    [300, 0],
  ],
  follow: [
    [0, 0],
    [35, 1.5],
    [60, 0],
    [175, -0.7],
    [300, 0],
  ],
  tail: [
    [0, 0],
    [30, 1.8],
    [60, 0],
    [185, -1.3],
    [300, 0],
  ],
  wave: [
    [0, 0],
    [15, -4],
    [33, 5],
    [48, -2],
    [60, 0],
    [120, -4],
    [150, 4],
    [180, -3],
    [210, 2],
    [250, -1],
    [300, 0],
  ],
  tap: [
    [0, 0],
    [18, 3],
    [30, 3],
    [44, 0],
    [60, 0],
    [150, 0],
    [170, 2],
    [183, 0],
    [300, 0],
  ],
  sweep: [
    [0, 0],
    [28, -1.5],
    [60, 0],
    [150, 1.4],
    [235, -1],
    [300, 0],
  ],
  reach: [
    [0, 0],
    [18, -2],
    [35, 2],
    [60, 0],
    [175, 0.6],
    [300, 0],
  ],
  rest: [
    [0, 0],
    [60, 0],
    [170, 0.35],
    [300, 0],
  ],
  hold: [
    [0, 0],
    [60, 0],
    [180, 0.2],
    [300, 0],
  ],
  shield: [
    [0, 0],
    [25, -1.8],
    [60, 0],
    [170, 0.6],
    [300, 0],
  ],
  cloth: [
    [0, 0],
    [36, -1.5],
    [60, 0],
    [180, 1],
    [270, -0.35],
    [300, 0],
  ],
};
