import { useTranslations } from 'next-intl';
import { BrandLoader } from '@/components/brand/brand-loader';
import { Mascot } from '@/components/brand/mascot';
import { LOADING_BOUNDARY_ATTR } from '@/lib/loading';

/**
 * The branded route loader: the seal keeping watch in a small ticket, floating over the page skeleton. It is `fixed`
 * and sits OUTSIDE any animated container's reach (the skeletons have no entrance transform), so it takes no room,
 * never moves and never blocks a tap. Drop it into any `loading.tsx` / Suspense fallback beside the skeleton.
 *
 * The ~100ms debounce is CSS only (`.loading-seal-delayed`, src/app/loading.css): the ticket is server-rendered
 * invisible and fades in after the delay, so a fast navigation never flashes it and a hard load shows it even if the
 * streamed fallback is never hydrated. The status words are in the DOM from the first paint (`role=status`, outside
 * any `aria-busy` region); with reduced motion the seal is a still pose, shown after the same delay without a fade.
 */
export function LoadingSeal({ label }: { label?: string }) {
  const t = useTranslations('shell');
  const text = label ?? t('loadingPage');
  return (
    <div
      {...{ [LOADING_BOUNDARY_ATTR]: '' }}
      data-testid="loading-seal"
      className="pointer-events-none fixed inset-x-0 top-[26dvh] z-30 flex justify-center px-4"
    >
      <div
        aria-hidden="true"
        data-testid="loading-seal-ticket"
        className="loading-seal-delayed bg-card/95 border-ink shadow-pop flex items-center gap-3 rounded-3xl border-2 py-2 ps-3 pe-6 backdrop-blur-sm md:gap-4 md:py-3 md:ps-4 md:pe-8"
      >
        <Mascot mood="loading" priority className="w-20 md:w-28" sizes="112px" />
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
