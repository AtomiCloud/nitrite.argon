'use client';
/* eslint-disable @next/next/no-img-element -- responsive pre-optimised art, eager still before optional motion */
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import './landing-scenes.css';

type Step = 1 | 2 | 3 | 4 | 5;
export type Scene = 'hero' | 'pick' | 'relax' | 'watch' | 'catch' | 'inbox' | 'why' | 'cta';
const stepScenes: Record<Step, Scene> = { 1: 'pick', 2: 'relax', 3: 'watch', 4: 'catch', 5: 'inbox' };

/** Keep the server-rendered poster until a complete frame has been drawn.
 * No renderer or layer requests for hidden scenes or reduced motion. */
function usePainting(ref: React.RefObject<HTMLDivElement | null>, scene: Scene) {
  useEffect(() => {
    const host = ref.current;
    const surface = host?.querySelector<HTMLDivElement>('.landing-art-player');
    if (!host || !surface || !('IntersectionObserver' in window)) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = media.matches;
    let visible = false,
      disposed = false,
      loading = false,
      failed = false;
    let frame = 0,
      elapsed = 0,
      last = 0,
      generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let draw: ((ms: number) => void) | undefined;
    const active = () => !disposed && visible && document.visibilityState === 'visible' && !reduced;
    const reset = () => {
      generation++;
      loading = false;
      draw = undefined;
      elapsed = 0;
      surface.replaceChildren();
      host.dataset.ready = 'false';
    };
    const fail = () => {
      reset();
      failed = true;
      sync();
    };
    function tick(now: number) {
      if (!draw || !active()) return;
      try {
        if (now - last >= 1000 / 30 - 1) {
          elapsed += last ? now - last : 0;
          last = now;
          draw(elapsed);
        }
        frame = requestAnimationFrame(tick);
      } catch {
        fail();
      }
    }
    async function start() {
      timer = undefined;
      if (!active()) return;
      loading = true;
      const current = ++generation;
      host!.dataset.motion = 'loading';
      try {
        await host!
          .querySelector('img')
          ?.decode()
          .catch(() => undefined);
        if (current !== generation || !active()) return;
        const { loadLayers, painter } = await import('./paint');
        if (current !== generation || !active()) return;
        const images = await loadLayers(scene);
        if (current !== generation || !active()) return;
        const canvas = document.createElement('canvas');
        const paint = painter(canvas, scene, images);
        draw = ms => {
          const width = Math.min(1536, Math.ceil((surface!.clientWidth * devicePixelRatio) / 3) * 3);
          const height = (width * 2) / 3;
          if (width !== canvas.width || height !== canvas.height) {
            canvas.width = width;
            canvas.height = height;
          }
          paint(ms);
        };
        draw(0);
        surface!.replaceChildren(canvas);
        host!.dataset.ready = 'true';
      } catch {
        if (current === generation) fail();
      } finally {
        if (current === generation) {
          loading = false;
          sync();
        }
      }
    }
    function sync() {
      if (disposed) return;
      if (reduced) reset();
      const play = active() && !!draw;
      host!.dataset.play = String(play);
      host!.dataset.motion = failed ? 'error' : play ? 'playing' : draw ? 'paused' : loading ? 'loading' : 'static';
      if (!play) {
        cancelAnimationFrame(frame);
        frame = last = 0;
      } else if (!frame) frame = requestAnimationFrame(tick);
      if (!active()) {
        clearTimeout(timer);
        timer = undefined;
      } else if (!draw && !failed && !loading && !timer) timer = setTimeout(start, scene === 'hero' ? 500 : 120);
    }
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries.at(-1);
        if (!entry) return;
        visible = entry.intersectionRatio >= 0.3;
        sync();
      },
      { threshold: [0, 0.3] },
    );
    observer.observe(host);
    document.addEventListener('visibilitychange', sync);
    // Consume the delivered preference once. Polling MediaQueryList.matches
    // inside RAF can observe a new value before the browser fires change.
    const preference = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      sync();
    };
    media.addEventListener('change', preference);
    return () => {
      disposed = true;
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      media.removeEventListener('change', preference);
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      reset();
    };
  }, [ref, scene]);
}

export function LandingScene({
  scene,
  step,
  instance,
  className,
  style,
}: {
  scene: Scene;
  step?: Step;
  instance?: 'mobile';
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  usePainting(ref, scene);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid={step ? `step-scene-${step}` : `landing-scene-${scene}${instance ? `-${instance}` : ''}`}
      data-scene={scene}
      data-step={step}
      data-play="false"
      data-ready="false"
      data-motion="static"
      className={cn('landing-art', className)}
      style={style}
    >
      <img
        className="landing-art-image"
        src={`/brand/landing/${scene}/poster-960.webp`}
        srcSet={`/brand/landing/${scene}/poster-480.webp 480w, ${scene === 'hero' ? `/brand/landing/${scene}/poster-672.webp 672w, /brand/landing/${scene}/poster-1008.avif 1008w, /brand/landing/${scene}/poster-1200.webp 1200w` : `/brand/landing/${scene}/poster-960.webp 960w, /brand/landing/${scene}/poster-1088.webp 1088w`}`}
        sizes={
          scene === 'hero'
            ? '(max-width: 639px) and (max-height: 660px) 192px, (max-width: 639px) and (max-height: 760px) 300px, (max-width: 639px) min(336px, 100vw - 32px), (min-width: 1280px) 600px, (min-width: 1024px) 448px, 512px'
            : scene === 'why' || scene === 'cta'
              ? '320px'
              : '(min-width: 768px) 544px, 90vw'
        }
        width={960}
        height={640}
        alt=""
        loading={scene === 'hero' ? 'eager' : 'lazy'}
        fetchPriority={scene === 'hero' ? 'high' : 'low'}
        decoding={scene === 'hero' ? 'auto' : 'async'}
        draggable={false}
      />
      <div className="landing-art-player" />
    </div>
  );
}
export function StepScene({ step }: { step: Step }) {
  return <LandingScene step={step} scene={stepScenes[step]} />;
}
