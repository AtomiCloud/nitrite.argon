'use client';
/* eslint-disable @next/next/no-img-element -- static, pre-optimised WebP layers with srcset (public/brand/seal); next/image would need sharp at runtime */
import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { DURATION, EASE, SPRING, lookToward, nextBlink, shouldAnimate, type SealMood } from '@/lib/motion';
import rig from './seal-rig.json';

/**
 * The SnatcherSeal mascot, animated. Three layers sliced from the owner's art
 * (scripts/brand/slice-seal.mjs): tail behind, body, head in front, with eyelids over the eyes.
 * Choreography is CSS (src/app/motion.css, `.seal`); this file only adds what CSS cannot:
 *  - pause when off screen / in a hidden tab (`data-live`), entrance only if it scrolls in (`data-enter`)
 *  - a natural, randomised blink (sometimes double)
 *  - fine pointers: the head turns toward the cursor; hover perks up; a tap gives a soft squish
 * With `prefers-reduced-motion: reduce` none of this runs; each mood keeps a still pose.
 *
 * Moods:
 *  idle     breathes, looks around, blinks              (why-us, wallet)
 *  wave     friendly head tilt + a two-beat tail flick   (hero, sign-in, register, footer, profile)
 *  cheer    one squash-and-settle, smiling eyes, sparkle burst, then idle (success)
 *  worried  bowed head, slanted lids, fidget, sweat drop (errors, 404, declined)
 *  sleepy   eyes shut, slow deep breaths, nodding, z's   (empty lists)
 *  loading  keeping watch: looks left … right …, tail taps slowly (a booking being snatched)
 */
export type { SealMood };

const LAYERS = ['tail', 'body', 'head'] as const;
const srcSet = (layer: (typeof LAYERS)[number] | 'mouth-closed') =>
  [360, 720, 1080].map(w => `/brand/seal/${layer}-${w}.webp ${w}w`).join(', ');

const rigStyle = {
  '--head-x': `${rig.pivots.head.x}%`,
  '--head-y': `${rig.pivots.head.y}%`,
  '--tail-x': `${rig.pivots.tail.x}%`,
  '--tail-y': `${rig.pivots.tail.y}%`,
  '--seal-lid-top': rig.lid.top,
  '--seal-lid-bottom': rig.lid.bottom,
} as CSSProperties;

// sleepy keeps the smile line but closes the open mouth (rig.mouth: the patch's box)
const mouthStyle: CSSProperties = {
  left: `${rig.mouth.left}%`,
  top: `${rig.mouth.top}%`,
  width: `${rig.mouth.width}%`,
  height: `${rig.mouth.height}%`,
};

// eye boxes, grown a little so the lids cover the anti-aliased ink ring
const EYE_PAD = 0.14;
const eyeStyle = (e: (typeof rig.eyes)[number]): CSSProperties => ({
  left: `${e.left - e.width * EYE_PAD}%`,
  top: `${e.top - e.height * EYE_PAD}%`,
  width: `${e.width * (1 + 2 * EYE_PAD)}%`,
  height: `${e.height * (1 + 2 * EYE_PAD)}%`,
});

const SPARKS: [x: number, y: number, colour: string][] = [
  [12, 22, 'var(--sun)'],
  [88, 18, 'var(--sky)'],
  [93, 52, 'var(--catch)'],
  [5, 56, 'var(--sky)'],
  [26, 6, 'var(--catch)'],
  [74, 5, 'var(--sun)'],
];

export function Seal({
  mood = 'idle',
  className,
  priority = false,
  sizes = '(min-width: 768px) 360px, 60vw',
  alt = '',
}: {
  mood?: SealMood;
  className?: string;
  priority?: boolean;
  /** `sizes` for the srcset; default fits a hero-size seal */
  sizes?: string;
  alt?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const skin = `seal-skin-${useId().replace(/:/g, '')}`;
  useSealMotion(ref, mood);
  return (
    <div
      ref={ref}
      className={cn('mascot seal relative isolate aspect-[720/798]', className)}
      data-mood={mood}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      style={rigStyle}
    >
      <div className="seal-stage">
        <div className="seal-lift">
          <div className="seal-squish">
            <div className="seal-breathe">
              {LAYERS.map(layer => {
                const img = (
                  <img
                    key={layer}
                    src={`/brand/seal/${layer}-720.webp`}
                    srcSet={srcSet(layer)}
                    sizes={sizes}
                    width={rig.box.width}
                    height={rig.box.height}
                    alt=""
                    draggable={false}
                    loading={priority ? 'eager' : 'lazy'}
                    fetchPriority={priority && layer !== 'tail' ? 'high' : undefined}
                    decoding="async"
                    className={cn('seal-layer', `seal-${layer}`)}
                  />
                );
                if (layer !== 'head') return img;
                return (
                  <div key={layer} className="seal-head-look">
                    <div className="seal-head">
                      {img}
                      {rig.eyes.map((e, i) => (
                        <span key={e.left} className="seal-eye" style={eyeStyle(e)}>
                          <Lids skin={`${skin}-${i}`} />
                        </span>
                      ))}
                      {mood === 'worried' ? (
                        <svg className="seal-fx seal-drop top-[13%] right-[12%] w-[8%]" viewBox="0 0 20 28" aria-hidden>
                          <path
                            d="M10 1C6 9 2 14 2 19a8 8 0 0016 0c0-5-4-10-8-18z"
                            fill="var(--sky-soft)"
                            stroke="var(--sky)"
                            strokeWidth="2.5"
                          />
                        </svg>
                      ) : null}
                      {mood === 'sleepy' ? (
                        <img
                          src="/brand/seal/mouth-closed-720.webp"
                          srcSet={srcSet('mouth-closed')}
                          sizes={sizes}
                          alt=""
                          draggable={false}
                          loading={priority ? 'eager' : 'lazy'}
                          decoding="async"
                          className="seal-mouth absolute select-none"
                          style={mouthStyle}
                        />
                      ) : null}
                      {mood === 'sleepy' ? (
                        <svg className="seal-fx top-[-2%] right-[4%] w-[20%]" viewBox="0 0 40 40" aria-hidden>
                          <g className="font-display" fontWeight={800} fill="var(--sky)">
                            <text className="seal-z" x="6" y="34" fontSize="18">
                              z
                            </text>
                            <text className="seal-z" x="20" y="20" fontSize="13">
                              z
                            </text>
                          </g>
                        </svg>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        {mood === 'cheer' ? (
          <svg className="seal-fx inset-[-8%] size-[116%]" viewBox="0 0 100 100" aria-hidden>
            {SPARKS.map(([x, y, c], i) => (
              <path
                key={i}
                className="seal-spark"
                style={{ '--i': i } as CSSProperties}
                d={`M${x} ${y - 4}l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z`}
                fill={c}
                stroke="var(--ink)"
                strokeWidth="0.6"
              />
            ))}
          </svg>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Eyelids, drawn in the eye box (viewBox 100×100): an upper lid of head skin whose lower edge is a
 * soft ‿ with one even lash stroke, and a lower lid fading grey → cream like the face below the eye.
 * Open = slid out of the (round, clipped) eye box; closed = translate 0. Colours are sampled from the art.
 */
function Lids({ skin }: { skin: string }) {
  return (
    <>
      <svg className="seal-lid seal-lid-bottom" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id={skin} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.6" stopColor="var(--seal-lid-top)" />
            <stop offset="0.95" stopColor="var(--seal-lid-bottom)" />
          </linearGradient>
        </defs>
        <path d="M-5 105V72Q50 34 105 72V105Z" fill={`url(#${skin})`} />
      </svg>
      <svg className="seal-lid seal-lid-top" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <path d="M-5-5H105V58Q50 80-5 58Z" fill="var(--seal-lid-top)" />
        <path d="M4 57Q50 79 96 57" fill="none" stroke="var(--seal-ink)" strokeWidth="5.5" strokeLinecap="round" />
      </svg>
    </>
  );
}

// ── Behaviour ─────────────────────────────────────────────────────────────────────────────

/** One IntersectionObserver for every seal on the page. */
const watchers = new Map<Element, (inView: boolean) => void>();
let observer: IntersectionObserver | undefined;
function watchInView(el: Element, cb: (inView: boolean) => void) {
  observer ??= new IntersectionObserver(entries => entries.forEach(e => watchers.get(e.target)?.(e.isIntersecting)), {
    rootMargin: '64px',
  });
  watchers.set(el, cb);
  observer.observe(el);
  return () => {
    watchers.delete(el);
    observer?.unobserve(el);
  };
}

/** One pointer listener for every live seal; batched to one update per frame. */
const lookers = new Set<(p: { x: number; y: number }) => void>();
let pointer: { x: number; y: number } | undefined;
let frame = 0;
const onPointerMove = (e: PointerEvent) => {
  if (e.pointerType !== 'mouse') return;
  pointer = { x: e.clientX, y: e.clientY };
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    if (pointer) lookers.forEach(fn => fn(pointer!));
  });
};
function followPointer(fn: (p: { x: number; y: number }) => void) {
  if (lookers.size === 0) window.addEventListener('pointermove', onPointerMove, { passive: true });
  lookers.add(fn);
  if (pointer) fn(pointer);
  return () => {
    lookers.delete(fn);
    if (lookers.size === 0 && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (lookers.size === 0) window.removeEventListener('pointermove', onPointerMove);
  };
}

function blink(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.seal-lid').forEach(lid => {
    const from = getComputedStyle(lid).transform;
    const closed = 'translateY(0)';
    lid.animate([{ transform: from }, { transform: closed, offset: 0.4 }, { transform: from }], {
      duration: DURATION.quick,
      easing: EASE.inOut,
    });
  });
}

function squish(root: HTMLElement) {
  const press = 110;
  const duration = press + SPRING.squish.duration;
  root
    .querySelector('.seal-squish')
    ?.animate(
      [
        { transform: 'none', easing: EASE.out },
        { transform: 'scale(1.06, 0.92)', offset: press / duration, easing: SPRING.squish.easing },
        { transform: 'none' },
      ],
      { duration, composite: 'add' },
    );
}

function useSealMotion(ref: React.RefObject<HTMLDivElement | null>, mood: SealMood) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    let inView = false;
    let seen = false;
    let live = false;
    let blinkTimer: ReturnType<typeof setTimeout> | undefined;
    let stopLooking: (() => void) | undefined;

    const scheduleBlink = () => {
      const plan = nextBlink(mood);
      if (!plan) return;
      blinkTimer = setTimeout(() => {
        blink(root);
        if (plan.double) blinkTimer = setTimeout(() => (blink(root), scheduleBlink()), DURATION.quick + 90);
        else scheduleBlink();
      }, plan.delay);
    };
    const look = (p: { x: number; y: number }) => {
      const { x, y } = lookToward(p, root.getBoundingClientRect());
      root.style.setProperty('--look-x', String(x));
      root.style.setProperty('--look-y', String(y));
    };

    const update = () => {
      const next = shouldAnimate({ reduced: reduce.matches, inView, hidden: document.hidden });
      if (next === live) return;
      live = next;
      root.toggleAttribute('data-live', live);
      clearTimeout(blinkTimer);
      stopLooking?.();
      stopLooking = undefined;
      if (!live) return;
      scheduleBlink();
      if (finePointer.matches && mood !== 'sleepy') stopLooking = followPointer(look);
    };

    const layers = [...root.querySelectorAll<HTMLImageElement>('img.seal-layer')];
    if (layers.some(img => !img.complete)) {
      root.setAttribute('data-pending', '');
      Promise.all(layers.map(img => img.decode().catch(() => undefined))).then(() =>
        root.removeAttribute('data-pending'),
      );
    }
    const unwatch = watchInView(root, isIn => {
      // a seal that starts off screen gets an entrance when it scrolls in; one already painted does not pop
      if (!seen && !isIn && !reduce.matches) root.setAttribute('data-enter', '');
      seen = true;
      inView = isIn;
      update();
    });
    const onEnter = () => finePointer.matches && root.toggleAttribute('data-hover', true);
    const onLeave = () => root.toggleAttribute('data-hover', false);
    const onDown = () => {
      if (!live) return;
      squish(root);
      if (mood !== 'sleepy') blink(root);
    };
    root.addEventListener('pointerenter', onEnter);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('pointerdown', onDown);
    document.addEventListener('visibilitychange', update);
    reduce.addEventListener('change', update);
    return () => {
      unwatch();
      clearTimeout(blinkTimer);
      stopLooking?.();
      root.removeEventListener('pointerenter', onEnter);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', update);
      reduce.removeEventListener('change', update);
      root.removeAttribute('data-live');
      root.style.removeProperty('--look-x');
      root.style.removeProperty('--look-y');
    };
  }, [ref, mood]);
}
