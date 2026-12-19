/* eslint-disable @next/next/no-img-element -- static, pre-optimised images with srcset (public/brand); next/image would need sharp at runtime */
import { cn } from '@/lib/utils';

/**
 * The SnatcherSeal mascot: the animated, whole seal (./seal.tsx; motion system in
 * src/lib/motion.ts + src/app/motion.css). `Mascot` stays the name every page imports.
 */
export { Seal as Mascot } from './seal';
export type { SealMood as MascotMood } from '@/lib/motion';

/** "How it works" step art (1–5), from the same first frames as the landing scenes. */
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
      src={`/brand/step${step}-v2-960.avif`}
      srcSet={`/brand/step${step}-v2-480.avif 480w, /brand/step${step}-v2-960.avif 960w`}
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

// intrinsic sizes of public/brand/step{n}-v2-960.avif (trimmed)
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
      fetchPriority="low"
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
