import { useTranslations } from 'next-intl';
import { BrandLoader } from '@/components/brand/brand-loader';
import { Mascot } from '@/components/brand/mascot';
import { LOADING_BOUNDARY_ATTR } from '@/lib/loading';
import { cn } from '@/lib/utils';

/**
 * The branded route loader: the seal keeping watch with the brand loader and one short line, drawn IN PLACE in the page
 * placeholder (put it last inside a `loading.tsx` skeleton or a Suspense fallback). It is part of the page that
 * replaces the old one: no card, no shadow, no scrim; the header and nav stay put, like a native app. It sits over the
 * top of the skeleton on a soft paper glow (no edge), takes no room and never blocks a tap.
 *
 * Debounced in CSS (src/app/loading.css): the WHOLE placeholder (skeleton included) is server-rendered invisible and
 * fades in only once the wait has lasted ~300ms, so a fast navigation shows no loader at all, and a hard load shows it
 * without hydration. Once shown it stays at least ~400ms (src/lib/route-hold.ts). The status words are in the DOM from
 * the first paint (`role=status`); with reduced motion the seal and the loader are a still pose.
 *
 * The seal is the shared brand mascot (`Mascot`, src/components/brand/seal.tsx; art in public/brand/seal/), so a
 * redraw of the mascot shows here too.
 */
export function LoadingSeal({
  label,
  className,
}: {
  label?: string;
  /** where it sits, when the default (12dvh down) would land on a dark block of the skeleton */
  className?: string;
}) {
  const t = useTranslations('shell');
  const text = label ?? t('loadingPage');
  return (
    <div
      {...{ [LOADING_BOUNDARY_ATTR]: '' }}
      data-testid="loading-seal"
      className={cn('pointer-events-none absolute inset-x-0 top-[12dvh] z-10 flex justify-center px-4', className)}
    >
      <div
        aria-hidden="true"
        data-testid="loading-seal-ticket"
        className="flex flex-col items-center gap-3 rounded-full bg-[radial-gradient(closest-side,var(--background)_72%,transparent)] px-16 py-10"
      >
        {/* Not a priority image: the placeholder is often replaced before it ever shows, and on a slow network a
            high-priority fetch here pushed the real page behind it. `sizes` matches the drawn width (96px phone,
            128px from md), so a 3x phone takes the 360w file (~37 KB) instead of the 720w one (~78 KB). */}
        <Mascot mood="loading" className="w-24 md:w-32" sizes="(min-width: 768px) 128px, 96px" />
        <p className="text-foreground inline-flex items-center gap-2 text-base font-bold md:text-lg">
          <BrandLoader className="size-5 md:size-6" />
          {text}
        </p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {text}
      </p>
    </div>
  );
}
