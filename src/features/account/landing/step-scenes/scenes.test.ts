import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { baseMask, clipPath, holeShape, scenePoints, scenes, shrinkClip, squareBox, type StepNo } from './scenes';

const STEPS: StepNo[] = [1, 2, 3, 4, 5];
const css = readFileSync(join(__dirname, 'step-scenes.css'), 'utf8');

/** The text inside `@media (prefers-reduced-motion: no-preference) { … }` (brace-matched). */
function motionBlock(src: string): { inside: string; outside: string } {
  const start = src.indexOf('@media (prefers-reduced-motion: no-preference)');
  const open = src.indexOf('{', start);
  let depth = 0;
  let end = open;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}') depth--;
    if (depth === 0) {
      end = i;
      break;
    }
  }
  return { inside: src.slice(open, end + 1), outside: src.slice(0, start) + src.slice(end + 1) };
}

describe('step scenes geometry', () => {
  it('has one scene per step, sized like the 960px step art', () => {
    // arrange
    const expected = { 1: 826, 2: 796, 3: 933, 4: 724, 5: 885 };
    // act
    const dims = STEPS.map(s => scenes[s].dims);
    // assert
    expect(dims).toEqual(STEPS.map(s => [960, expected[s]]));
  });

  it('keeps every slice, origin and eyelid on the art', () => {
    // arrange
    const outside = (n: number) => n < 0 || n > 100;
    // act
    const bad = STEPS.flatMap(s => scenePoints(scenes[s]).filter(([x, y]) => outside(x) || outside(y)));
    // assert
    expect(bad).toEqual([]);
  });

  it('gives every seal blinking eyelids (two per face)', () => {
    // arrange / act
    const lids = STEPS.map(s => scenes[s].lids.length + scenes[s].parts.reduce((n, p) => n + (p.lids?.length ?? 0), 0));
    // assert
    expect(lids).toEqual([2, 2, 2, 2, 2]);
  });

  it('names parts uniquely within a scene', () => {
    // arrange / act
    const dupes = STEPS.filter(s => {
      const names = scenes[s].parts.map(p => p.name);
      return new Set(names).size !== names.length;
    });
    // assert
    expect(dupes).toEqual([]);
  });

  it('turns clips into CSS clip-paths in the art box', () => {
    // arrange
    const poly = {
      kind: 'poly',
      pts: [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
    } as const;
    const ellipse = { kind: 'ellipse', cx: 10, cy: 20, rx: 3, ry: 4 } as const;
    // act
    const [p, e] = [clipPath(poly), clipPath(ellipse)];
    // assert
    expect(p).toBe('polygon(1% 2%, 3% 4%, 5% 6%)');
    expect(e).toBe('ellipse(3% 4% at 10% 20%)');
  });

  it('corrects square boxes for the art aspect ratio', () => {
    // arrange / act
    const b = squareBox(50, 50, 10, [1000, 500]);
    // assert: 10% of the width is 20% of the (half as tall) height
    expect(b).toEqual({ x: 45, y: 40, w: 10, h: 20 });
  });

  it('shrinks holes towards their centre so slices always overlap them', () => {
    // arrange
    const square = {
      kind: 'poly',
      pts: [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
    } as const;
    // act
    const s = shrinkClip(square, 0.9);
    // assert
    expect(s).toEqual({
      kind: 'poly',
      pts: [
        [0.5, 0.5],
        [9.5, 0.5],
        [9.5, 9.5],
        [0.5, 9.5],
      ],
    });
  });

  it('only masks the base art when a scene cuts a hole', () => {
    // arrange
    const withHoles = STEPS.filter(s => scenes[s].parts.some(p => holeShape(p)));
    // act
    const masks = STEPS.map(s => baseMask(scenes[s]));
    // assert
    expect(withHoles).toEqual([1, 3, 5]);
    expect(masks[1]).toBeUndefined();
    expect(decodeURIComponent(masks[2]!)).toContain("fill-rule='evenodd'");
  });

  it('cuts the bell hole only on its open-air side (custom shape)', () => {
    // arrange
    const bell = scenes[5].parts.find(p => p.name === 'bell')!;
    // act
    const hole = holeShape(bell)!;
    // assert
    expect(hole).not.toBe(bell.clip);
    expect(hole.kind === 'poly' && Math.max(...hole.pts.map(p => p[0]))).toBeLessThan(12);
  });
});

describe('step scenes motion (step-scenes.css)', () => {
  const { inside, outside } = motionBlock(css);

  it('only animates with reduced motion off', () => {
    // arrange
    const animating = /(^|[\s;{])animation(-name)?\s*:/m;
    // act
    const rulesOutside = outside.replace(/@keyframes[\s\S]*$/, '');
    // assert
    expect(inside).toMatch(animating);
    expect(rulesOutside).not.toMatch(animating);
  });

  it('pauses every animation while the scene is off screen or the tab is hidden', () => {
    // arrange / act
    const pause = css.includes(".scene[data-play='false'] *") && css.includes('animation-play-state: paused');
    // assert
    expect(pause).toBe(true);
  });

  it('keyframes only touch transform and opacity', () => {
    // arrange
    const frames = [...css.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\n\}/g)].map(m => m[1]);
    // act
    const props = new Set(frames.flatMap(f => [...f.matchAll(/([a-z-]+)\s*:/g)].map(m => m[1])));
    // assert
    expect(frames.length).toBeGreaterThan(10);
    expect([...props].sort()).toEqual(['opacity', 'transform']);
  });

  it('gives every moving part an animation in its own scene', () => {
    // arrange
    const parts = STEPS.flatMap(s => scenes[s].parts.map(p => ({ s, name: p.name })));
    // act
    const missing = parts.filter(
      ({ s, name }) =>
        !inside.includes(`.scene[data-step='${s}'] [data-part='${name}']`) &&
        !inside.includes(`.scene[data-step='${s}'] [data-part^='${name.replace(/\d+$/, '')}']`),
    );
    // assert
    expect(missing).toEqual([]);
  });

  it('defines the scene timing as local tokens that are easy to swap', () => {
    // arrange / act
    const tokens = ['--scene-ease', '--scene-pop', '--scene-blink', '--scene-loop'].filter(t => !css.includes(`${t}:`));
    // assert
    expect(tokens).toEqual([]);
  });
});
