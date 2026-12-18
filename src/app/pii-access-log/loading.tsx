import { LoadingSeal } from '@/components/brand/loading-seal';
import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';

/** /pii-access-log skeleton: a title, the filter panel and a few rows, at their final sizes, with the seal over it. */
export default function Loading() {
  return (
    <PageContainer wide className="min-h-dvh" enter={false}>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="h-44 w-full rounded-2xl md:h-28" />
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-2xl" />
      ))}
      <LoadingSeal />
    </PageContainer>
  );
}
