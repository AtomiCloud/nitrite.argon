'use client';
/* eslint-disable @next/next/no-img-element -- static, pre-optimised AVIF layers with srcset (public/brand/seal); next/image would need sharp at runtime */
import { useEffect, useRef, type CSSProperties } from 'react';
import { watchArtMotion } from '@/lib/art-motion';
import { cn } from '@/lib/utils';
import { DURATION, EASE, SPRING, lookToward, nextBlink, shouldAnimate, type SealMood } from '@/lib/motion';
export type { SealMood };

// Each image contains three complete poses, open, half-blink and closed.
// The hero and small portrait use the same painted master as these poses.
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
  const pose = mood === 'sleepy' || mood === 'worried' ? mood : mood === 'wave' || mood === 'cheer' ? 'wave' : 'idle';
  const asset = (w: number) => `/brand/seal/${pose}-v2-${w}.avif`;
  useSealMotion(ref, mood);
  return (
    <div
      ref={ref}
      className={cn('mascot seal relative isolate aspect-[720/798]', className)}
      data-mood={mood}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      <div className="seal-stage">
        <div className="seal-lift">
          <div className="seal-squish">
            <div className="seal-breathe">
              <div className="seal-head-look">
                <div className="seal-head">
                  <img
                    className="seal-layer seal-lid seal-lid-top"
                    src={asset(720)}
                    srcSet={[360, 720, 1080].map(w => asset(w) + ' ' + w + 'w').join(', ')}
                    width={720}
                    height={2394}
                    sizes={sizes}
                    alt=""
                    draggable={false}
                    loading={priority ? 'eager' : 'lazy'}
                    fetchPriority={priority ? 'high' : undefined}
                    decoding="async"
                  />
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
  const image = root.querySelector('.seal-lid');
  image?.getAnimations().forEach(a => a.cancel());
  image?.animate(
    [0, 50, 100, 50, 0].map(y => ({ objectPosition: '50% ' + y + '%', easing: 'steps(1, end)' })),
    { duration: DURATION.quick, composite: 'replace' },
  );
}

function squish(root: HTMLElement) {
  const press = 110;
  const duration = press + SPRING.squish.duration;
  root
    .querySelector('.seal-squish')
    ?.animate(
      [
        { transform: 'none', easing: EASE.out },
        { transform: 'translateY(2%) scale(0.97)', offset: press / duration, easing: SPRING.squish.easing },
        { transform: 'none' },
      ],
      { duration, composite: 'add' },
    );
}

function useSealMotion(ref: React.RefObject<HTMLDivElement | null>, mood: SealMood) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let allowed = false;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    let inView = false;
    let observed = false;
    let shown = false;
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
      const next = shouldAnimate({ reduced: !allowed, inView, hidden: document.hidden });
      if (next === live) return;
      live = next;
      root.toggleAttribute('data-live', live);
      clearTimeout(blinkTimer);
      stopLooking?.();
      stopLooking = undefined;
      if (!live) {
        root
          .querySelector('.seal-lid')
          ?.getAnimations()
          .forEach(a => a.cancel());
        return;
      }
      scheduleBlink();
      if (finePointer.matches && mood !== 'sleepy') stopLooking = followPointer(look);
    };

    const unwatch = watchInView(root, isIn => {
      // a seal that starts off screen gets an entrance when it scrolls in; one already painted does not pop
      if (!observed && !isIn && allowed) root.setAttribute('data-enter', '');
      observed = true;
      shown ||= isIn;
      inView = isIn;
      update();
    });
    const unwatchMotion = watchArtMotion(value => {
      allowed = value;
      // Never fade a visible seal back to zero if idle arrives late or the network recovers.
      if (!allowed) root.removeAttribute('data-enter');
      else if (observed && !shown) root.setAttribute('data-enter', '');
      if (!allowed) root.removeAttribute('data-hover');
      update();
    });
    const onEnter = () => live && finePointer.matches && root.toggleAttribute('data-hover', true);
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

    return () => {
      unwatch();
      clearTimeout(blinkTimer);
      stopLooking?.();
      root.removeEventListener('pointerenter', onEnter);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', update);
      unwatchMotion();
      root.removeAttribute('data-enter');
      root.removeAttribute('data-live');
      root.style.removeProperty('--look-x');
      root.style.removeProperty('--look-y');
    };
  }, [ref, mood]);
}
