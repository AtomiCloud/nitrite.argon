'use client';
/* eslint-disable @next/next/no-img-element -- static, pre-optimised WebP with srcset (public/brand), same as <StepArt> */
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { baseMask, clipPath, scenes, type Box, type Fx, type StepNo } from './scenes';
import './step-scenes.css';

const pct = (b: Box): React.CSSProperties => ({
  left: `${b.x}%`,
  top: `${b.y}%`,
  width: `${b.w}%`,
  height: `${b.h}%`,
});

/** Plays while at least this much of the scene is on screen. */
const VISIBLE = 0.3;

/**
 * Whether a scene should be playing: on screen and the tab is visible.
 * Starts false (server render and no-JS = the still art).
 */
function usePlaying(ref: React.RefObject<HTMLElement | null>) {
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting && e.intersectionRatio >= VISIBLE), {
      threshold: [0, VISIBLE, 0.6],
    });
    io.observe(el);
    const onVis = () => setTabVisible(document.visibilityState === 'visible');
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ref]);
  return onScreen && tabVisible;
}

function Img({ step, style, className }: { step: StepNo; style?: React.CSSProperties; className?: string }) {
  return (
    <img
      src={`/brand/step${step}-960.webp`}
      srcSet={`/brand/step${step}-480.webp 480w, /brand/step${step}-960.webp 960w`}
      sizes="(min-width: 768px) 480px, 90vw"
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn('absolute inset-0 size-full select-none', className)}
      style={style}
    />
  );
}

/** Feathered lids fade out over their outer edge, so they are drawn a little bigger than the measured eye box. */
const LID_GROW = 1.12;

function Lid({ box }: { box: Box }) {
  const w = box.w * LID_GROW;
  const h = box.h * LID_GROW;
  return <span className="scene-lid" style={pct({ x: box.x - (w - box.w) / 2, y: box.y - (h - box.h) / 2, w, h })} />;
}

function FxLayer({ fx }: { fx: Fx }) {
  const style: React.CSSProperties = {
    ...pct(fx.box),
    ...(fx.rotate ? { rotate: `${fx.rotate}deg` } : {}),
    ...(fx.delay ? ({ '--d': `${fx.delay}s` } as React.CSSProperties) : {}),
  };
  const common = { 'data-fx': fx.name, 'data-kind': fx.kind, 'data-tone': fx.tone, style };
  switch (fx.kind) {
    case 'steam':
      return (
        <svg {...common} className="scene-fx" viewBox="0 0 40 100" fill="none" preserveAspectRatio="none">
          <path className="scene-wisp" d="M18 96c-8-12 8-20 0-32s8-20 0-32" />
          <path className="scene-wisp" d="M27 96c-7-10 7-18 0-28s7-18 0-28" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg {...common} className="scene-fx" viewBox="0 0 20 20">
          <path d="M10 0l2.2 7.8L20 10l-7.8 2.2L10 20l-2.2-7.8L0 10l7.8-2.2z" />
        </svg>
      );
    case 'rings':
      return (
        <svg {...common} className="scene-fx" viewBox="0 0 100 40" fill="none" preserveAspectRatio="none">
          {[0, 1, 2].map(i => (
            <ellipse
              key={i}
              className="scene-ring"
              style={{ '--i': i } as React.CSSProperties}
              cx="50"
              cy="20"
              rx="48"
              ry="18"
            />
          ))}
        </svg>
      );
    case 'speed':
      return (
        <svg {...common} className="scene-fx" viewBox="0 0 100 100" fill="none" preserveAspectRatio="none">
          {[12, 30, 47, 63, 80].map((y, i) => (
            <line
              key={y}
              className="scene-streak"
              style={{ '--i': i } as React.CSSProperties}
              x1="40"
              x2="100"
              y1={y}
              y2={y}
            />
          ))}
        </svg>
      );
    case 'chime':
      return (
        <svg {...common} className="scene-fx" viewBox="0 0 40 100" fill="none" preserveAspectRatio="none">
          <path className="scene-chime" d="M30 14 22 2" />
          <path className="scene-chime" d="M18 38 6 32" />
          <path className="scene-chime" d="M18 62 5 64" />
        </svg>
      );
    case 'beam':
      return (
        <span {...common} className="scene-fx">
          <span className="scene-beam-dot" />
        </span>
      );
    case 'shine':
      return (
        <span {...common} className="scene-fx">
          <span className="scene-shine-bar" />
        </span>
      );
    default:
      return <span {...common} className="scene-fx" />;
  }
}

/**
 * One animated "How it works" illustration. Plays when scrolled into view,
 * pauses off-screen and in hidden tabs, and is the still art with reduced
 * motion (see ./step-scenes.css). Decorative: hidden from screen readers.
 */
export function StepScene({ step, className }: { step: StepNo; className?: string }) {
  const scene = scenes[step];
  const ref = useRef<HTMLDivElement>(null);
  const playing = usePlaying(ref);
  const mask = baseMask(scene);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid={`step-scene-${step}`}
      data-step={step}
      data-play={playing ? 'true' : 'false'}
      className={cn('scene relative w-full select-none', className)}
      style={{ aspectRatio: `${scene.dims[0]} / ${scene.dims[1]}` }}
    >
      <Img step={step} className="scene-base" style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined} />
      {scene.lids.map((l, i) => (
        <Lid key={i} box={l} />
      ))}
      {scene.parts.map(p => (
        <div
          key={p.name}
          className="scene-part"
          data-part={p.name}
          data-flash={p.flash ? '' : undefined}
          style={{ transformOrigin: `${p.origin[0]}% ${p.origin[1]}%` }}
        >
          <Img step={step} style={{ clipPath: clipPath(p.clip) }} />
          {p.lids?.map((l, i) => <Lid key={i} box={l} />)}
        </div>
      ))}
      {scene.fx.map((f, i) => (
        <FxLayer key={`${f.name}-${i}`} fx={f} />
      ))}
    </div>
  );
}
