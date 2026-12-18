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
  return (
    <PageContainer className="min-h-dvh" enter={false}>
      <div className="flex h-[60px] flex-col justify-end gap-1.5 md:h-[75px]">
        <Skeleton className="h-8 w-44 rounded-lg md:h-11" />
        <Skeleton className="h-[18px] w-72 max-w-full rounded-full" />
      </div>
      <div className="flex flex-col gap-5">
        <div className="flex h-[136px] flex-col gap-4 sm:h-[200px]">
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />
            ))}
          </div>
          <Skeleton className="min-h-0 flex-1 rounded-xl" />
        </div>
        <RowSkeleton rows={3} tags actions />
      </div>
      <LoadingSeal />
    </PageContainer>
  );
}
