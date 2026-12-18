'use client';
/* eslint-disable @next/next/no-img-element -- responsive pre-optimised art, eager still before optional motion */
import { useEffect, useRef } from 'react';
import type { AnimationItem, LottiePlayer } from 'lottie-web';
import { cn } from '@/lib/utils';
import './landing-scenes.css';

type Step = 1 | 2 | 3 | 4 | 5;
export type Scene = 'hero' | 'pick' | 'relax' | 'watch' | 'catch' | 'inbox' | 'why' | 'cta';
const stepScenes: Record<Step, Scene> = { 1: 'pick', 2: 'relax', 3: 'watch', 4: 'catch', 5: 'inbox' };
let playerModule: Promise<LottiePlayer> | undefined;
const animations = new Map<Scene, Promise<unknown>>();
function loadPlayer() {
  return (playerModule ??= import('lottie-web/build/player/lottie_light.min')
    .then(module => module.default)
    .catch(error => {
      playerModule = undefined;
      throw error;
    }));
}
function loadAnimation(scene: Scene) {
  let pending = animations.get(scene);
  if (!pending) {
    pending = fetch(`/brand/landing-lottie/${scene}/animation.json`)
      .then(response => {
        if (!response.ok) throw new Error('Animation unavailable');
        return response.json();
      })
      .catch(error => {
        animations.delete(scene);
        throw error;
      });
    animations.set(scene, pending);
  }
  return pending;
}
async function decodeSprites(data: unknown, scene: Scene) {
  const assets = (data as { assets?: { p: string; u?: string }[] }).assets ?? [];
  await Promise.all(
    assets.map(async asset => {
      const image = new Image();
      image.decoding = 'async';
      image.src = `/brand/landing-lottie/${scene}/${asset.u ?? ''}${asset.p}`;
      await image.decode();
    }),
  );
  return assets.length;
}

/** Lottie also creates preload nodes in <defs>. Verify the painted nodes,
 * whose requests can fail independently when an asset is revalidated. */
function watchPaintedSprites(surface: HTMLDivElement, expected: number, loaded: () => void, failed: () => void) {
  const seen = new Set<SVGImageElement>();
  const complete = new Set<SVGImageElement>();
  const cleanup: (() => void)[] = [];
  let disposed = false;
  const track = () => {
    if (disposed) return;
    for (const image of surface.querySelectorAll<SVGImageElement>('svg image')) {
      if (image.closest('defs') || seen.has(image)) continue;
      seen.add(image);
      const ready = () => {
        complete.add(image);
        if (complete.size === expected) loaded();
      };
      image.addEventListener('load', ready);
      image.addEventListener('error', failed);
      cleanup.push(() => {
        image.removeEventListener('load', ready);
        image.removeEventListener('error', failed);
      });
    }
  };
  const observer = new MutationObserver(track);
  observer.observe(surface, { childList: true, subtree: true });
  track();
  return () => {
    disposed = true;
    observer.disconnect();
    cleanup.forEach(remove => remove());
  };
}

/** Server-render the still. Load motion only after decoding it, while visible.
 * Reduced motion never imports the player or downloads an animation. */
function useRig(ref: React.RefObject<HTMLDivElement | null>, scene: Scene) {
  useEffect(() => {
    const host = ref.current;
    const surface = host?.querySelector<HTMLDivElement>('.landing-art-player');
    if (!host || !surface || !('IntersectionObserver' in window)) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false,
      disposed = false,
      loading = false,
      ready = false;
    let generation = 0;
    let item: AnimationItem | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let readinessTimer: ReturnType<typeof setTimeout> | undefined;
    let stopWatching: (() => void) | undefined;
    const active = () => visible && document.visibilityState === 'visible' && !media.matches;
    function sync() {
      const play = active() && ready;
      host!.dataset.play = String(play);
      if (play) item?.play();
      else item?.pause();
      if (item && ready) host!.dataset.lottieState = play ? 'playing' : 'paused';
      if (!item && !loading && active() && !timer) {
        timer = setTimeout(
          () => {
            timer = undefined;
            if (active()) void start();
          },
          scene === 'hero' ? 500 : 120,
        );
      }
    }
    async function start() {
      loading = true;
      const current = ++generation;
      host!.dataset.lottieState = 'loading';
      try {
        await host!
          .querySelector('img')
          ?.decode()
          .catch(() => undefined);
        if (disposed || current !== generation || !active()) return;
        const [player, data] = await Promise.all([loadPlayer(), loadAnimation(scene)]);
        if (disposed || current !== generation || !active()) return;
        const spriteCount = await decodeSprites(data, scene);
        if (disposed || current !== generation || !active()) return;
        let looping = false;
        let domReady = false,
          imagesReady = spriteCount === 0,
          paintedReady = spriteCount === 0;
        const reveal = () => {
          if (ready || !domReady || !imagesReady || !paintedReady || disposed || current !== generation || !item)
            return;
          // Construction can swallow its first synchronous draw error before
          // listeners exist. Force a fresh, observed draw while the still covers it.
          const checkedItem = item;
          checkedItem.goToAndStop(1, true);
          if (item !== checkedItem || disposed || current !== generation) return;
          checkedItem.goToAndStop(0, true);
          if (item !== checkedItem || disposed || current !== generation) return;
          if (readinessTimer) clearTimeout(readinessTimer);
          stopWatching?.();
          stopWatching = undefined;
          ready = true;
          host!.dataset.ready = 'true';
          sync();
        };
        const failed = () => {
          if (disposed || current !== generation) return;
          if (readinessTimer) clearTimeout(readinessTimer);
          stopWatching?.();
          stopWatching = undefined;
          ready = false;
          host!.dataset.ready = 'false';
          host!.dataset.play = 'false';
          host!.dataset.lottieState = 'error';
          host!.dataset.segment = 'still';
          delete host!.dataset.loopRange;
          const failedItem = item;
          item = undefined;
          // Lottie may be iterating its shared RAF manager when it emits error.
          // Removing an item from that list must wait until its callback unwinds.
          queueMicrotask(() => failedItem?.destroy());
        };
        // Observe before construction: cached SVG image events can follow its
        // synchronous setup before DOMLoaded. The deadline also catches errors
        // emitted synchronously before event handlers can be registered.
        stopWatching = watchPaintedSprites(
          surface!,
          spriteCount,
          () => {
            paintedReady = true;
            reveal();
          },
          failed,
        );
        readinessTimer = setTimeout(failed, 8000);
        host!.dataset.segment = 'entrance';
        delete host!.dataset.loopRange;
        item = player.loadAnimation({
          container: surface!,
          renderer: 'svg',
          autoplay: false,
          loop: false,
          initialSegment: [0, 60],
          animationData: structuredClone(data),
          assetsPath: `/brand/landing-lottie/${scene}/`,
          rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false },
        });
        item.addEventListener('DOMLoaded', () => {
          domReady = true;
          reveal();
        });
        item.addEventListener('loaded_images', () => {
          imagesReady = true;
          reveal();
        });
        item.addEventListener('data_failed', failed);
        item.addEventListener('error', failed);
        item.addEventListener('complete', () => {
          const completedItem = item;
          if (!completedItem || looping) return;
          looping = true;
          completedItem.loop = true;
          completedItem.playSegments([60, 300], true);
          if (item !== completedItem || disposed || current !== generation) return;
          // Expose the player's actual range for integration checks, rather
          // than requiring a screenshot to catch a single transition frame.
          host!.dataset.loopRange = `${completedItem.firstFrame}:${completedItem.totalFrames}`;
          host!.dataset.segment = 'idle';
          sync();
        });
      } catch {
        if (!disposed && current === generation) {
          if (readinessTimer) clearTimeout(readinessTimer);
          stopWatching?.();
          stopWatching = undefined;
          item?.destroy();
          item = undefined;
          host!.dataset.lottieState = 'error';
        }
      } finally {
        if (current === generation) {
          loading = false;
          if (!disposed && !item && host!.dataset.lottieState !== 'error') {
            host!.dataset.lottieState = 'static';
            sync();
          }
        }
      }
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
    const preference = () => {
      if (media.matches) {
        generation++;
        loading = false;
        ready = false;
        if (timer) clearTimeout(timer);
        if (readinessTimer) clearTimeout(readinessTimer);
        stopWatching?.();
        stopWatching = undefined;
        timer = undefined;
        item?.destroy();
        item = undefined;
        host.dataset.ready = 'false';
        host.dataset.lottieState = 'static';
        host.dataset.segment = 'still';
        delete host.dataset.loopRange;
      }
      sync();
    };
    document.addEventListener('visibilitychange', sync);
    media.addEventListener('change', preference);
    return () => {
      disposed = true;
      generation++;
      observer.disconnect();
      if (timer) clearTimeout(timer);
      if (readinessTimer) clearTimeout(readinessTimer);
      stopWatching?.();
      document.removeEventListener('visibilitychange', sync);
      media.removeEventListener('change', preference);
      item?.destroy();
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
  useRig(ref, scene);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid={step ? `step-scene-${step}` : `landing-scene-${scene}${instance ? `-${instance}` : ''}`}
      data-scene={scene}
      data-step={step}
      data-play="false"
      data-ready="false"
      data-lottie-state="static"
      data-segment="still"
      className={cn('landing-art', className)}
      style={style}
    >
      <img
        className="landing-art-image"
        src={`/brand/landing-lottie/${scene}/poster-960.webp`}
        srcSet={`/brand/landing-lottie/${scene}/poster-480.webp 480w, ${scene === 'hero' ? `/brand/landing-lottie/${scene}/poster-672.webp 672w, /brand/landing-lottie/${scene}/poster-1008.webp 1008w, /brand/landing-lottie/${scene}/poster-1200.webp 1200w` : `/brand/landing-lottie/${scene}/poster-960.webp 960w, /brand/landing-lottie/${scene}/poster-1088.webp 1088w`}`}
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
        fetchPriority={scene === 'hero' ? 'high' : undefined}
        decoding="async"
        draggable={false}
      />
      <div className="landing-art-player" />
    </div>
  );
}
export function StepScene({ step }: { step: Step }) {
  return <LandingScene step={step} scene={stepScenes[step]} />;
}
