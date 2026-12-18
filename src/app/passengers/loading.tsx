import { PageContainer } from '@/components/data/page-header';
import { RowSkeleton } from '@/components/data/row-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageContainer className="max-w-3xl">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-48 rounded-lg" />
      </div>
      <Skeleton className="h-12 w-full rounded-xl" />
      <RowSkeleton rows={4} />
    </PageContainer>
  );
}
