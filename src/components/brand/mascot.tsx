/* eslint-disable @next/next/no-img-element -- static, pre-optimised WebP with srcset (public/brand); next/image would need sharp at runtime */
import { cn } from '@/lib/utils';

/**
 * The SnatcherSeal mascot, from the owner's brand art (public/brand/, made
 * from the owner's original brand files by the export notes in docs/DESIGN-REFS.md).
 *
 * Moods drive CSS motion (src/app/motion.css; all off with reduced motion):
 *  idle    breathes + blinks            (hero, profile)
 *  wave    sways hello + blinks         (sign-in, register, welcome)
 *  cheer   hops + sparkles              (ticket secured, deposit success)
 *  worried frets + sweat drop           (declined card, errors, 404)
 *  sleepy  eyes shut + Zzz              (empty lists)
 */
export type MascotMood = 'idle' | 'wave' | 'cheer' | 'worried' | 'sleepy';

// Eye centres / sizes on mascot-*.webp, in % of the image box (measured).
const EYES = [
  { left: 22.2, top: 35.7 },
  { left: 60.1, top: 35.7 },
] as const;

export function Mascot({
  mood = 'idle',
  className,
  priority = false,
  sizes = '(min-width: 768px) 360px, 60vw',
  alt = '',
}: {
  mood?: MascotMood;
  className?: string;
  priority?: boolean;
  /** `sizes` for the srcset; default fits a hero-size mascot */
  sizes?: string;
  alt?: string;
}) {
  return (
    <div
      className={cn('mascot relative isolate aspect-[720/798]', className)}
      data-mood={mood}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      <div className="mascot-body absolute inset-0">
        <img
          src="/brand/mascot-720.webp"
          srcSet="/brand/mascot-360.webp 360w, /brand/mascot-720.webp 720w, /brand/mascot-1080.webp 1080w"
          sizes={sizes}
          width={720}
          height={798}
          alt=""
          draggable={false}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          className="size-full object-contain select-none"
        />
        {/* eyelids: closed for sleepy, blink otherwise */}
        {EYES.map(e => (
          <span
            key={e.left}
            className="mascot-lid absolute rounded-[50%]"
            style={{ left: `${e.left - 8}%`, top: `${e.top - 7.6}%`, width: '16%', height: '15.2%' }}
          />
        ))}
      </div>
      {mood === 'worried' ? (
        <svg className="mascot-drop absolute top-[8%] right-[18%] w-[9%]" viewBox="0 0 20 28" aria-hidden="true">
          <path
            d="M10 1C6 9 2 14 2 19a8 8 0 0016 0c0-5-4-10-8-18z"
            fill="var(--sky-soft)"
            stroke="var(--sky)"
            strokeWidth="2.5"
          />
        </svg>
      ) : null}
      {mood === 'sleepy' ? (
        <span className="font-display text-sky pointer-events-none absolute top-[2%] right-[14%] font-extrabold">
          <span className="mascot-z inline-block text-[clamp(14px,6cqw,32px)]">z</span>
          <span className="mascot-z inline-block -translate-y-3 text-[clamp(11px,4.5cqw,24px)]">z</span>
        </span>
      ) : null}
      {mood === 'cheer' ? (
        <svg className="pointer-events-none absolute inset-[-8%] size-[116%]" viewBox="0 0 100 100" aria-hidden="true">
          {[
            [12, 20, 'var(--sun)'],
            [86, 16, 'var(--sky)'],
            [92, 52, 'var(--catch)'],
            [6, 58, 'var(--sky)'],
            [24, 6, 'var(--catch)'],
            [74, 4, 'var(--sun)'],
          ].map(([x, y, c], i) => (
            <path
              key={i}
              className="mascot-spark"
              style={{ '--i': i } as React.CSSProperties}
              d={`M${x} ${Number(y) - 4}l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z`}
              fill={c as string}
              stroke="var(--ink)"
              strokeWidth="0.6"
            />
          ))}
        </svg>
      ) : null}
    </div>
  );
}

/** "How it works" step art (1–5), from the owner's step illustrations. */
export function StepArt({
  step,
  className,
  sizes = '(min-width: 768px) 480px, 90vw',
}: {
  step: 1 | 2 | 3 | 4 | 5;
  className?: string;
  sizes?: string;
}) {
  const dims = STEP_DIMS[step];
  return (
    <img
      src={`/brand/step${step}-960.webp`}
      srcSet={`/brand/step${step}-480.webp 480w, /brand/step${step}-960.webp 960w`}
      sizes={sizes}
      width={dims[0]}
      height={dims[1]}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn('h-auto w-full select-none', className)}
    />
  );
}

// intrinsic sizes of public/brand/step{n}-960.webp (trimmed)
const STEP_DIMS: Record<1 | 2 | 3 | 4 | 5, [number, number]> = {
  1: [960, 826],
  2: [960, 796],
  3: [960, 933],
  4: [960, 724],
  5: [960, 885],
};

/** The seal-face logo mark (transparent). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/logo-96.webp"
      srcSet="/brand/logo-96.webp 1x, /brand/logo-192.webp 2x"
      width={96}
      height={90}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn('h-auto select-none', className)}
    />
  );
}
