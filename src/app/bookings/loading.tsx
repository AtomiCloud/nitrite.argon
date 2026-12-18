import { PageContainer } from '@/components/data/page-header';
import { RowSkeleton } from '@/components/data/row-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * /bookings skeleton: title, status pills, the filters bar, then rows in the same ink frame as the real list.
 * Checkout (/bookings/purchase), its success page and the booking detail have their own.
 */
export default function Loading() {
  return (
    <PageContainer className="max-w-3xl">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-44 rounded-lg" />
        <Skeleton className="h-4 w-72 max-w-full rounded-full" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      <Skeleton className="h-14 w-full rounded-[1.25rem]" />
      <RowSkeleton rows={3} tags actions />
    </PageContainer>
  );
}
