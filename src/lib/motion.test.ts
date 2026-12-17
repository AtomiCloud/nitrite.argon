import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BLINK_GAP,
  DURATION,
  EASE,
  LOOP,
  SEAL_MOODS,
  SPRING,
  lookToward,
  nextBlink,
  shouldAnimate,
  spring,
} from './motion';

const css = readFileSync(new URL('../app/motion.css', import.meta.url), 'utf8');
/** whitespace-collapsed (prettier wraps the long linear() lists) */
const flat = css.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')');
const values = (easing: string) => easing.slice('linear('.length, -1).split(', ').map(Number);

describe('spring', () => {
  it('starts at 0, ends exactly at 1, and settles', () => {
    // arrange
    const config = { stiffness: 170, damping: 17 };

    // act
    const s = spring(config);

    // assert
    const v = values(s.easing);
    expect(v[0]).toBe(0);
    expect(v.at(-1)).toBe(1);
    expect(Math.abs(v.at(-2)! - 1)).toBeLessThan(0.01);
    expect(s.duration).toBeGreaterThan(300);
    expect(s.duration).toBeLessThan(2000);
  });

  it('an underdamped spring overshoots once, softly; a critically damped one never does', () => {
    // arrange
    const soft = { stiffness: 170, damping: 17 };
    const critical = { stiffness: 100, damping: 20 };

    // act
    const a = spring(soft);
    const b = spring(critical);

    // assert
    expect(a.overshoot).toBeGreaterThan(0.02);
    expect(a.overshoot).toBeLessThan(0.1);
    expect(b.overshoot).toBe(0);
    expect(Math.max(...values(b.easing))).toBeLessThanOrEqual(1);
  });

  it('stiffer springs settle faster', () => {
    // arrange / act
    const slow = spring({ stiffness: 100, damping: 14 });
    const fast = spring({ stiffness: 400, damping: 28 });

    // assert
    expect(fast.duration).toBeLessThan(slow.duration);
  });

  it('rejects impossible springs', () => {
    // act / assert
    expect(() => spring({ stiffness: 0, damping: 10 })).toThrow();
    expect(() => spring({ stiffness: 100, damping: -1 })).toThrow();
  });

  it('none of the system springs bounces more than ~15% (subtle, not a gimmick)', () => {
    // act / assert
    for (const s of Object.values(SPRING)) expect(s.overshoot).toBeLessThan(0.15);
  });
});

describe('tokens are the same in CSS and TS', () => {
  it('springs (easing and duration)', () => {
    // arrange
    const names = Object.keys(SPRING) as (keyof typeof SPRING)[];

    // act / assert
    for (const name of names) {
      expect(flat).toContain(`--ease-spring-${name}: ${SPRING[name].easing};`);
      expect(flat).toContain(`--motion-spring-${name}: ${SPRING[name].duration}ms;`);
    }
  });

  it('durations, loops and easings', () => {
    // arrange
    const kebab = (s: string) => s.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

    // act / assert
    for (const [k, v] of Object.entries(DURATION)) expect(flat).toContain(`--motion-${k}: ${v}ms;`);
    for (const [k, v] of Object.entries(LOOP)) expect(flat).toContain(`--loop-${kebab(k)}: ${v}ms;`);
    for (const [k, v] of Object.entries(EASE)) expect(flat).toContain(`--ease-${kebab(k)}: ${v};`);
  });

  it('every seal animation is inside the reduced-motion guard', () => {
    // arrange
    const guard = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    const outside = css.slice(0, guard);

    // act / assert
    expect(guard).toBeGreaterThan(0);
    expect(outside).not.toMatch(/animation:/);
    expect(outside).not.toMatch(/transition:/);
  });

  it('the seal only animates transform and opacity', () => {
    // arrange
    const sealKeyframes = [...css.matchAll(/@keyframes seal-[\w-]+ \{([\s\S]*?)\n\}/g)].map(m => m[1]);
    const props = sealKeyframes.flatMap(body => [...body.matchAll(/^\s+([a-z-]+):/gm)].map(m => m[1]));

    // act / assert
    expect(sealKeyframes.length).toBeGreaterThan(10);
    expect(new Set(props)).toEqual(new Set(['transform', 'opacity', 'animation-timing-function']));
  });
});

describe('shouldAnimate', () => {
  it.each([
    [{ reduced: false, inView: true, hidden: false }, true],
    [{ reduced: true, inView: true, hidden: false }, false],
    [{ reduced: false, inView: false, hidden: false }, false],
    [{ reduced: false, inView: true, hidden: true }, false],
  ])('%o → %s', (state, expected) => {
    // act / assert
    expect(shouldAnimate(state)).toBe(expected);
  });
});

describe('nextBlink', () => {
  it('stays inside the mood’s gap, at both ends of the random range', () => {
    for (const mood of SEAL_MOODS) {
      const gap = BLINK_GAP[mood];
      if (!gap) continue;
      // arrange
      const low = () => 0;
      const high = () => 0.9999;

      // act
      const a = nextBlink(mood, low)!;
      const b = nextBlink(mood, high)!;

      // assert
      expect(a.delay).toBe(gap[0]);
      expect(b.delay).toBeLessThanOrEqual(gap[1]);
      expect(b.delay).toBeGreaterThan(gap[1] - 5);
    }
  });

  it('a sleeping seal does not blink', () => {
    // act / assert
    expect(nextBlink('sleepy')).toBeNull();
  });

  it('sometimes blinks twice (second random draw), a worried seal more often', () => {
    // arrange
    const draws = (second: number) => {
      const seq = [0.5, second];
      return () => seq.shift()!;
    };

    // act / assert
    expect(nextBlink('idle', draws(0.1))!.double).toBe(true);
    expect(nextBlink('idle', draws(0.25))!.double).toBe(false);
    expect(nextBlink('worried', draws(0.25))!.double).toBe(true);
  });

  it('a worried seal blinks more often than a calm one', () => {
    // act / assert
    expect(BLINK_GAP.worried![1]).toBeLessThan(BLINK_GAP.idle![1]);
  });

  it('spreads blinks out (no metronome): 200 random gaps are not all the same', () => {
    // arrange
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

    // act
    const delays = new Set(Array.from({ length: 200 }, () => nextBlink('idle', rand)!.delay));

    // assert
    expect(delays.size).toBeGreaterThan(150);
  });
});

describe('lookToward', () => {
  const box = { left: 100, top: 100, width: 200, height: 220 };

  it('looks straight ahead when the cursor is on the head', () => {
    // act
    const look = lookToward({ x: 200, y: 188 }, box);

    // assert
    expect(look).toEqual({ x: 0, y: 0 });
  });

  it('turns toward the cursor, left/right and up/down', () => {
    // act
    const right = lookToward({ x: 600, y: 188 }, box);
    const left = lookToward({ x: -200, y: 188 }, box);
    const below = lookToward({ x: 200, y: 600 }, box);

    // assert
    expect(right.x).toBeGreaterThan(0.5);
    expect(left.x).toBeLessThan(-0.5);
    expect(below.y).toBeGreaterThan(0.5);
  });

  it('never goes past ±1, however far the cursor is', () => {
    // act
    const far = lookToward({ x: 1e6, y: -1e6 }, box);

    // assert
    expect(far.x).toBeLessThanOrEqual(1);
    expect(far.y).toBeGreaterThanOrEqual(-1);
  });

  it('is smooth: a nearer cursor gives a smaller turn', () => {
    // act
    const near = lookToward({ x: 260, y: 188 }, box).x;
    const mid = lookToward({ x: 400, y: 188 }, box).x;
    const far = lookToward({ x: 900, y: 188 }, box).x;

    // assert
    expect(near).toBeLessThan(mid);
    expect(mid).toBeLessThan(far);
  });
});
