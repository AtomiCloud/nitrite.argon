'use client';
/* eslint-disable @next/next/no-img-element -- responsive pre-optimised art, eager still before optional motion */
import { useEffect, useRef, useState } from 'react';
import { watchArtMotion } from '@/lib/art-motion';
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
    let allowed = false;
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
    const active = () => !disposed && visible && document.visibilityState === 'visible' && allowed;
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
      if (!allowed) reset();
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
    const unwatch = watchArtMotion(value => {
      allowed = value;
      sync();
    });
    return () => {
      disposed = true;
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      unwatch();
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
  const [nearby, setNearby] = useState(scene === 'hero');
  useEffect(() => {
    const host = ref.current;
    if (!host || nearby) return;
    if (!('IntersectionObserver' in window)) {
      queueMicrotask(() => setNearby(true));
      return;
    }
    // Percentage root margins are relative to viewport width, even vertically.
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect();
          setNearby(true);
        }
      },
      { rootMargin: window.innerHeight + 'px 0px' },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [nearby]);
  usePainting(ref, scene);
  const poster = (width: number) =>
    '/brand/landing/' + scene + '/poster-' + (scene === 'hero' ? '' : 'v2-') + width + '.avif';
  const image = (
    <img
      className="landing-art-image"
      src={poster(960)}
      srcSet={(scene === 'hero' ? [480, 600, 672, 960, 1008, 1200] : [480, 960, 1088])
        .map(width => `${poster(width)} ${width}w`)
        .join(', ')}
      sizes={
        scene === 'hero'
          ? '(max-width: 639px) and (max-height: 660px) 192px, (max-width: 639px) and (max-height: 760px) 300px, (max-width: 639px) min(336px, 100vw - 32px), (min-width: 1280px) 600px, (min-width: 1024px) 448px, 512px'
          : scene === 'why' || scene === 'cta'
            ? scene === 'why'
              ? '(min-width: 768px) 320px, 256px'
              : '(min-width: 768px) 320px, 288px'
            : '(min-width: 768px) min(544px, 50vw - 16px), min(352px, 100vw - 32px)'
      }
      width={960}
      height={640}
      alt=""
      loading="eager"
      fetchPriority={scene === 'hero' ? 'high' : 'low'}
      decoding={scene === 'hero' ? 'auto' : 'async'}
      draggable={false}
    />
  );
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
      {nearby ? image : <noscript>{image}</noscript>}
      <div className="landing-art-player" />
    </div>
  );
}
export function StepScene({ step }: { step: Step }) {
  return <LandingScene step={step} scene={stepScenes[step]} />;
}
