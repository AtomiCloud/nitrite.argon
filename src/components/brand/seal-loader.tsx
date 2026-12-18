'use client';
import { Mascot } from '@/components/brand/mascot';
import { useLoaderShown } from '@/components/brand/loading-seal';
import { LOADING_BOUNDARY_ATTR } from '@/lib/loading';
import { cn } from '@/lib/utils';

/**
 * Full-page loading state: one large, centred seal keeping watch and one short message
 * (BunnyBooker's loader pattern, with our seal). Like LoadingSeal it waits ~100ms before it appears and is announced,
 * so a fast navigation never flashes it; the status is an empty mounted `role=status` filled at that moment.
 */
export function SealLoader({ label }: { label: string }) {
  const shown = useLoaderShown();
  return (
    <div
      {...{ [LOADING_BOUNDARY_ATTR]: '' }}
      data-testid="seal-loader"
      className="mx-auto flex max-w-md flex-col items-center gap-5 px-4 py-16 text-center md:py-24"
    >
      <div
        aria-hidden="true"
        className={cn('flex flex-col items-center gap-5', shown ? 'loading-seal-in' : 'opacity-0')}
      >
        <Mascot mood="loading" priority className="w-40 md:w-52" sizes="208px" />
        <p className="text-muted-foreground text-sm font-semibold">{label}</p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {shown ? label : ''}
      </p>
    </div>
  );
}
