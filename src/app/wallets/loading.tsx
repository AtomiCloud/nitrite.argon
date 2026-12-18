import { LoadingSeal } from '@/components/brand/loading-seal';
import { PageContainer } from '@/components/data/page-header';
import { RowSkeleton } from '@/components/data/row-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageContainer className="min-h-dvh" enter={false}>
      <Skeleton className="h-10 w-48 rounded-lg" />
      <RowSkeleton rows={6} />
      <LoadingSeal />
    </PageContainer>
  );
}
