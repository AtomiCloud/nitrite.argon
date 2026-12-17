'use client';
/* eslint-disable @next/next/no-img-element -- pre-optimised, responsive WebP artwork, no runtime image service */
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import './landing-scenes.css';

type Step = 1 | 2 | 3 | 4 | 5;
export type Scene = 'hero' | 'pick' | 'relax' | 'watch' | 'catch' | 'inbox' | 'why' | 'cta';
const stepScenes: Record<Step, Scene> = { 1: 'pick', 2: 'relax', 3: 'watch', 4: 'catch', 5: 'inbox' };

/** Freeze off screen and in background tabs; without JS the complete still is visible. */
function usePlaying(ref: React.RefObject<HTMLDivElement | null>) {
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.intersectionRatio >= 0.3), {
      threshold: [0, 0.3],
    });
    observer.observe(element);
    const visibility = () => setTabVisible(document.visibilityState === 'visible');
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [ref]);
  return onScreen && tabVisible;
}

function Art({
  scene,
  priority = false,
  className,
}: {
  scene: Scene | 'catch-backdrop';
  priority?: boolean;
  className?: string;
}) {
  return (
    <img
      src={`/brand/landing-v3/${scene}-960.webp`}
      srcSet={`/brand/landing-v3/${scene}-480.webp 480w, /brand/landing-v3/${scene}-960.webp 960w`}
      sizes={scene === 'why' || scene === 'cta' ? '320px' : '(min-width: 768px) 544px, 90vw'}
      width={960}
      height={640}
      alt=""
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      draggable={false}
      className={cn('landing-art-image', className)}
    />
  );
}

/** Raster regions are feathered and only grow from their resting size: no hard crop seams. */
function Detail({ scene, part }: { scene: Scene; part: string }) {
  return (
    <div className="landing-art-detail scene-part" data-part={part}>
      <Art scene={scene} />
    </div>
  );
}

function Sparkles() {
  return (
    <g className="landing-art-sparkles scene-fx" fill="#ffe29a">
      <path d="m24 25 1.4 4.6L30 31l-4.6 1.4L24 37l-1.4-4.6L18 31l4.6-1.4z" />
      <path d="m80 43 1.4 4.6L86 49l-4.6 1.4L80 55l-1.4-4.6L74 49l4.6-1.4z" />
      <path d="m60 8 1 3.5 3.5 1-3.5 1L60 17l-1-3.5-3.5-1 3.5-1z" />
    </g>
  );
}

/** Small independent foreground layers complement the illustrated action, rather than bobbing the whole scene. */
function Effects({ scene }: { scene: Scene }) {
  return (
    <svg className="landing-art-effects" viewBox="0 0 100 66.667" fill="none" aria-hidden="true">
      {scene === 'hero' ? (
        <g className="landing-art-rail scene-fx" stroke="#fffdf9" strokeWidth="0.7" strokeLinecap="round">
          <path d="M11 57h9M6 61h13M82 57h10" />
        </g>
      ) : null}
      {scene === 'pick' ? (
        <>
          <defs>
            <linearGradient id="landing-train-paint" x2="0" y2="1">
              <stop stopColor="#ffd4b7" />
              <stop offset="1" stopColor="#ec8d82" />
            </linearGradient>
          </defs>
          <g transform="translate(-2 -8) scale(0.48)">
            <g className="landing-art-train scene-part" data-part="train">
              <rect
                x="7"
                y="42"
                width="25"
                height="11"
                rx="4"
                fill="url(#landing-train-paint)"
                stroke="#15295a"
                strokeWidth="0.4"
              />
              <path d="M8 49h23v2H8z" fill="#fff1d9" />
              <rect x="9.5" y="44" width="5" height="3.5" rx="1" fill="#59768d" />
              <path d="M17 44h4v3.5h-4zm7 0h4v3.5h-4z" fill="#9ebec4" />
              <circle cx="10" cy="50" r="0.7" fill="#ffe7a8" />
              <circle cx="13" cy="54" r="1.8" fill="#15295a" />
              <circle cx="26" cy="54" r="1.8" fill="#15295a" />
              <path d="M5 56h29" stroke="#15295a" strokeWidth="0.35" strokeLinecap="round" />
            </g>
          </g>
          <circle className="landing-art-tap scene-fx" cx="55" cy="40" r="3" stroke="#fffdf9" strokeWidth="0.8" />
        </>
      ) : null}
      {scene === 'relax' ? (
        <g className="landing-art-glint scene-fx" stroke="#fffdf9" strokeWidth="1" strokeLinecap="round">
          <path d="m29 30 5-4m-3 6 5-4" />
        </g>
      ) : null}
      {scene === 'watch' ? (
        <>
          <g className="landing-art-search scene-fx">
            <path d="m35 28-25-13v26z" fill="#ffe29a" opacity="0.2" />
            <path d="m35 28-23 1" stroke="#ffe29a" strokeWidth="0.4" />
          </g>
          <circle className="landing-art-radar scene-fx" cx="18" cy="34" r="5" stroke="#9ddbc5" strokeWidth="0.7" />
          <circle
            className="landing-art-radar landing-art-radar-late scene-fx"
            cx="18"
            cy="34"
            r="5"
            stroke="#9ddbc5"
            strokeWidth="0.5"
          />
        </>
      ) : null}
      {scene === 'catch' ? (
        <>
          <g transform="rotate(-16 81 14)">
            <g className="landing-art-catch-ticket scene-part" data-part="caught-ticket">
              <path
                d="M68 6h26v4a3 3 0 0 0 0 6v4H68v-4a3 3 0 0 0 0-6Z"
                fill="#fff6df"
                stroke="#f48b82"
                strokeWidth="1.5"
              />
              <path d="M74 9v8m14-8v8" stroke="#eec568" strokeWidth="0.6" strokeDasharray="1 1" />
              <rect x="78" y="9" width="6" height="7" rx="1.5" fill="#15295a" />
              <rect x="79" y="10" width="4" height="2.5" rx="0.5" fill="#fff6df" />
              <circle cx="79.5" cy="14.2" r="0.6" fill="#fff6df" />
              <circle cx="82.5" cy="14.2" r="0.6" fill="#fff6df" />
              <path d="m79 17 1-1h2l1 1" stroke="#15295a" strokeWidth="0.7" />
            </g>
          </g>
          <Sparkles />
        </>
      ) : null}
      {scene === 'inbox' ? (
        <>
          <g transform="translate(2 -1) scale(0.6)">
            <g className="landing-art-mail scene-part" data-part="bell">
              <path
                d="M76 12h15a2 2 0 0 1 2 2v10H74V14a2 2 0 0 1 2-2Z"
                fill="#f6a899"
                stroke="#15295a"
                strokeWidth="0.4"
              />
              <path
                className="landing-art-flap"
                d="m74 13 9.5 7L93 13"
                fill="#fff1df"
                stroke="#15295a"
                strokeWidth="0.4"
              />
              <g className="landing-art-ticket">
                <rect x="79" y="17" width="9" height="6" rx="0.6" fill="#fff6df" stroke="#15295a" strokeWidth="0.35" />
                <path
                  d="m81 20 1.5 1.5 3-3"
                  stroke="#65bba6"
                  strokeWidth="0.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              <path d="m74 24 6-5m13 5-6-5" stroke="#dc887f" strokeWidth="0.35" />
            </g>
          </g>
          <g className="landing-art-confetti scene-fx" strokeWidth="1.3" strokeLinecap="round">
            <path d="m20 17 2 2m54 17 2-2m-7-24 1 3" stroke="#f48b82" />
            <path d="m31 9 1 3m52 21-2 1m-61 5 2-1" stroke="#65bba6" />
          </g>
        </>
      ) : null}
      {scene === 'why' ? (
        <g
          className="landing-art-check scene-fx"
          stroke="#fffdf9"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m26 13 4-4m-2 6 4-4" />
        </g>
      ) : null}
      {scene === 'cta' ? (
        <g className="landing-art-heart scene-fx" fill="#f48b82" stroke="#15295a" strokeWidth="0.5">
          <path d="M76 16c-7-6-10 4 0 9 10-5 7-15 0-9Z" />
        </g>
      ) : null}
    </svg>
  );
}

export function LandingScene({
  scene,
  step,
  instance,
  className,
}: {
  scene: Scene;
  step?: Step;
  instance?: 'mobile';
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const playing = usePlaying(ref);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid={step ? `step-scene-${step}` : `landing-scene-${scene}${instance ? `-${instance}` : ''}`}
      data-scene={scene}
      data-step={step}
      data-play={String(playing)}
      className={cn('landing-art', className)}
    >
      {scene === 'catch' ? (
        <>
          <Art scene="catch-backdrop" />
          <Detail scene={scene} part="leap" />
        </>
      ) : (
        <Art scene={scene} priority={scene === 'hero'} />
      )}
      {scene === 'hero' ? <Detail scene={scene} part="wave" /> : null}
      {scene === 'pick' ? <Detail scene={scene} part="flipper" /> : null}
      {scene === 'relax' ? <Detail scene={scene} part="belly" /> : null}
      {scene === 'watch' ? <Detail scene={scene} part="binoculars" /> : null}
      {scene === 'inbox' ? <Detail scene={scene} part="peek" /> : null}
      {scene === 'why' ? <Detail scene={scene} part="shield" /> : null}
      {scene === 'cta' ? <Detail scene={scene} part="goodbye" /> : null}
      <Effects scene={scene} />
    </div>
  );
}

/** Preserve the existing landing step test IDs and row contract. */
export function StepScene({ step }: { step: Step }) {
  return <LandingScene step={step} scene={stepScenes[step]} />;
}
