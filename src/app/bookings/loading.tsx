import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Generic page skeleton. This file also wraps the other /bookings/* routes that
 * have no loading.tsx of their own (e.g. /bookings/purchase), so it stays
 * neutral: a title and a few cards, not a list-specific layout.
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
