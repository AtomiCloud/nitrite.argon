'use client';
import { useTranslations } from 'next-intl';
import { useDelayedFlag } from '@/hooks/use-delayed-flag';
import { cn } from '@/lib/utils';
import { BrandLoader } from '@/components/brand/brand-loader';

/**
 * The results of a server-backed filter / range / search while the next ones load: they dim and stop taking taps at
 * once (`aria-busy`), and after ~300ms a small "Loading…" pill shows over them for at least ~400ms (a fast load never flashes it). The
 * pill's words go to a mounted `role=status` outside the busy region, once. Put everything the change replaces inside
 * (rows, counts, the empty state), so a stale count never sits beside the new filter.
 */
export function PendingResults({
  pending,
  children,
  className,
}: {
  pending: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const t = useTranslations('actions');
  const shown = useDelayedFlag(pending);
  return (
    <>
      <div
        data-testid="pending-results"
        data-pending={pending ? 'true' : undefined}
        aria-busy={pending || undefined}
        className={cn('relative transition-opacity', pending && 'pointer-events-none opacity-60', className)}
      >
        {children}
        {shown ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-6 z-10 flex justify-center">
            <span className="bg-card border-ink shadow-pop loading-seal-in flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-bold">
              <BrandLoader className="size-4" />
              {t('loading')}
            </span>
          </div>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {shown ? t('loading') : ''}
      </p>
    </>
  );
}
