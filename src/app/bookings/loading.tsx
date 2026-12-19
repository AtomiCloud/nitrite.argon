import { useTranslations } from 'next-intl';
import { statusItem, statusRow, useStatusOptions } from '@/features/trips/status-options';
import { cn } from '@/lib/utils';
import { LoadingSeal } from '@/components/brand/loading-seal';
import { PageContainer } from '@/components/data/page-header';
import { RowSkeleton } from '@/components/data/row-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * /bookings skeleton, laid out like the loaded page so nothing moves when the data lands: the same container, the
 * same header height (title + description), the same filters block (a chip row, then the fields; taller from `sm`
 * up where the secondary filters are open), then the rows in the same ink frame as the real list.
 * Checkout (/bookings/purchase), its success page and the booking detail have their own.
 */
export default function Loading() {
  const statuses = useStatusOptions();
  const t = useTranslations('trips.list');
  return (
    <PageContainer className="min-h-dvh" enter={false}>
      <div aria-hidden="true" className="flex flex-col gap-1.5">
        <Skeleton className="h-[1.05em] w-44 rounded-lg text-3xl md:text-[2.75rem]" />
        <Skeleton className="w-fit max-w-prose rounded-lg text-[15px]">
          <span className="invisible">{t('subtitle')}</span>
        </Skeleton>
      </div>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-4" aria-hidden="true">
          <div className={cn(statusRow, 'overflow-hidden')}>
            {statuses.map(({ value, label }) => (
              <Skeleton key={value} className={cn(statusItem, 'border-transparent')}>
                <span className="invisible">{label}</span>
              </Skeleton>
            ))}
          </div>
          <Skeleton className="h-[68px] rounded-xl sm:h-[132px]" />
        </div>
        <RowSkeleton rows={3} tags actions />
      </div>
      <LoadingSeal />
    </PageContainer>
  );
}
