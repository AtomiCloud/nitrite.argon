import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Generic /bookings list skeleton (a title, filter chips and a few cards). Checkout
 * (/bookings/purchase), its success page and the booking detail have their own.
 */
export default function Loading() {
  return (
    <PageContainer className="max-w-3xl">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-40 w-full rounded-2xl" />
      ))}
    </PageContainer>
  );
}
