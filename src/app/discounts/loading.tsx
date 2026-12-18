import { LoadingSeal } from '@/components/brand/loading-seal';
import { PageContainer } from '@/components/data/page-header';
import { RowSkeleton } from '@/components/data/row-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageContainer className="min-h-dvh" enter={false}>
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-56 rounded-lg" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <RowSkeleton rows={4} />
      </div>
      <LoadingSeal />
    </PageContainer>
  );
}
