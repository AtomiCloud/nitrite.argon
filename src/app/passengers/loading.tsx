import { LoadingSeal } from '@/components/brand/loading-seal';
import { PageContainer } from '@/components/data/page-header';
import { RowSkeleton } from '@/components/data/row-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * /passengers skeleton, laid out like the loaded page so nothing moves when the data lands: the same narrower
 * container, the header row with its Create Passenger action, the search field, the result count, then the rows
 * in the ink frame.
 */
export default function Loading() {
  return (
    <PageContainer className="min-h-dvh max-w-5xl" enter={false}>
      <div className="flex min-h-11 items-end justify-between gap-x-4 md:h-[46px]">
        <Skeleton className="h-8 w-48 rounded-lg md:h-11" />
        <Skeleton className="h-11 w-[169px] shrink-0 rounded-xl" />
      </div>
      <div className="flex flex-col gap-5">
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-5 w-24 rounded-full" />
        <RowSkeleton rows={4} />
      </div>
      <LoadingSeal />
    </PageContainer>
  );
}
