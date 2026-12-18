'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Mascot } from '@/components/brand/mascot';
import { LOADING_BOUNDARY_ATTR, startDelayed } from '@/lib/loading';
import { cn } from '@/lib/utils';

/** True once the loader has been on screen for `LOADER_DELAY_MS`: the same moment the seal appears and is announced. */
export function useLoaderShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => startDelayed(() => setShown(true)), []);
  return shown;
}

/**
 * The branded route loader: the seal keeping watch in a small ticket, floating over the page skeleton. It is `fixed`
 * and sits OUTSIDE any animated container's reach (the skeletons have no entrance transform), so it takes no room,
 * never moves and never blocks a tap. Drop it into any `loading.tsx` / Suspense fallback beside the skeleton.
 *
 * It waits ~100ms (src/lib/loading.ts) before it fades in, so a fast navigation never flashes it. The seal art is
 * mounted from the start (hidden), so there is no image pop-in. The live status is a mounted, empty
 * `role=status` that gets its words at the same moment, so a slow load is announced once and a fast one never; it is
 * not inside any `aria-busy` region. With reduced motion the seal is a still pose.
 */
export function LoadingSeal({ label }: { label?: string }) {
  const t = useTranslations('shell');
  const shown = useLoaderShown();
  const text = label ?? t('loadingPage');
  return (
    <div
      {...{ [LOADING_BOUNDARY_ATTR]: '' }}
      data-testid="loading-seal"
      data-shown={shown ? 'true' : 'false'}
      className="pointer-events-none fixed inset-x-0 top-[26dvh] z-30 flex justify-center px-4"
    >
      <div
        aria-hidden="true"
        data-testid="loading-seal-ticket"
        className={cn(
          'bg-card/95 border-ink shadow-pop flex items-center gap-3 rounded-3xl border-2 py-2 ps-3 pe-6 backdrop-blur-sm md:gap-4 md:py-3 md:ps-4 md:pe-8',
          shown ? 'loading-seal-in' : 'opacity-0',
        )}
      >
        <Mascot mood="loading" priority className="w-20 md:w-28" sizes="112px" />
        <p className="text-foreground text-base font-bold md:text-lg">{text}</p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {shown ? text : ''}
      </p>
    </div>
  );
}
