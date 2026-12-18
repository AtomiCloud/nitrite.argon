/**
 * The motion system: one set of durations, easings and springs for every animation, plus the
 * pure logic behind the seal (blink timing, looking toward the cursor, when to animate at all).
 *
 * CSS gets the same values as custom properties in src/app/motion.css (`--motion-*`, `--ease-*`);
 * motion.test.ts fails if the two drift apart. JS (Web Animations) reads them from here.
 *
 * Rules: transforms and opacity only; nothing moves with `prefers-reduced-motion: reduce`;
 * nothing loops while off-screen or in a hidden tab (see `shouldAnimate`).
 */

/** One-shot durations (ms). Loops have their own lengths, see `LOOP`. */
export const DURATION = {
  /** a blink, a press */
  quick: 160,
  /** small state changes (hover lean, lid droop) */
  base: 240,
  /** entrances, a lid closing for sleep */
  gentle: 420,
  /** the big one-shots (success settle) */
  slow: 900,
} as const;

/** Loop lengths (ms). Deliberately not multiples of each other, so layered loops never sync up and look mechanical. */
export const LOOP = {
  breathe: 4800,
  sleepBreathe: 6400,
  look: 9600,
  tail: 6800,
  wave: 5200,
  watch: 5600,
  fret: 3400,
  /** the brand loader: one bob of the ball = one roll of the wave */
  loader: 1400,
} as const;

/** Cubic-bezier easings. `sine` for breathing/drifting, `out` for things arriving, `inOut` for moves between poses. */
export const EASE = {
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  sine: 'cubic-bezier(0.37, 0, 0.63, 1)',
} as const;

export type SpringConfig = { stiffness: number; damping: number; mass?: number };
export type Spring = { easing: string; duration: number; overshoot: number };

/**
 * A damped spring (0 → 1) as a CSS `linear()` easing plus the time it takes to settle.
 * Underdamped springs overshoot once and settle: a soft, physical arrival without a bounce loop.
 */
export function spring({ stiffness, damping, mass = 1 }: SpringConfig, points = 48): Spring {
  if (stiffness <= 0 || damping <= 0 || mass <= 0) throw new Error('spring: stiffness, damping and mass must be > 0');
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const at = (t: number) => {
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
    }
    // critically / over-damped: no overshoot
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  };
  // settle = the envelope is within 0.1% of rest
  const settle = Math.log(1000) / (Math.min(zeta, 1) * w0);
  const values: number[] = [];
  let peak = 0;
  for (let i = 0; i <= points; i++) {
    const v = i === points ? 1 : at((settle * i) / points);
    peak = Math.max(peak, v);
    values.push(Math.round(v * 10000) / 10000);
  }
  return {
    easing: `linear(${values.join(', ')})`,
    duration: Math.round(settle * 1000),
    overshoot: Math.round((peak - 1) * 1000) / 1000,
  };
}

/** The springs. `settle`: arrivals (one gentle overshoot). `soft`: following the cursor. `squish`: the tap rebound. */
export const SPRING = {
  settle: spring({ stiffness: 170, damping: 17 }),
  soft: spring({ stiffness: 120, damping: 16 }),
  squish: spring({ stiffness: 320, damping: 19 }),
} as const;

// ── Seal ──────────────────────────────────────────────────────────────────────────────────

export const SEAL_MOODS = ['idle', 'wave', 'cheer', 'worried', 'sleepy', 'loading'] as const;
export type SealMood = (typeof SEAL_MOODS)[number];

/** Animate only when it can be seen and the viewer has not asked for less motion. */
export function shouldAnimate({ reduced, inView, hidden }: { reduced: boolean; inView: boolean; hidden: boolean }) {
  return !reduced && inView && !hidden;
}

export type BlinkPlan = { delay: number; double: boolean };

/** Blink gaps (ms) per mood: calm seals blink slowly, a worried or watchful one more often. Sleepy: eyes are shut. */
export const BLINK_GAP: Record<SealMood, [min: number, max: number] | null> = {
  idle: [2600, 6400],
  wave: [2600, 6000],
  cheer: [2800, 6400],
  worried: [1500, 3400],
  sleepy: null,
  loading: [1800, 4200],
};

/** When to blink next, randomised like a real blink (a calm 2.6–6.4 s gap, sometimes a double blink). */
export function nextBlink(mood: SealMood, rand: () => number = Math.random): BlinkPlan | null {
  const gap = BLINK_GAP[mood];
  if (!gap) return null;
  const [min, max] = gap;
  const delay = Math.round(min + rand() * (max - min));
  const double = rand() < (mood === 'worried' ? 0.3 : 0.18);
  return { delay, double };
}

/**
 * Where the seal looks (−1…1 on each axis) given the cursor and the seal's box: toward the cursor,
 * strongest within a couple of seal-widths and easing off smoothly (never snapping to the edge).
 */
export function lookToward(
  pointer: { x: number; y: number },
  box: { left: number; top: number; width: number; height: number },
) {
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height * 0.4; // the head
  const reach = Math.max(box.width * 2.5, 320);
  const soft = (d: number) => d / (1 + Math.abs(d)); // smooth saturation
  const x = soft((pointer.x - cx) / (reach / 2));
  const y = soft((pointer.y - cy) / (reach / 2));
  return { x: round3(x), y: round3(y) };
}

const round3 = (n: number) => Math.round(n * 1000) / 1000 || 0;
