import { LoadingSeal } from '@/components/brand/loading-seal';
import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageContainer className="min-h-dvh" wide enter={false}>
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-80 w-full" />
      <Skeleton className="h-80 w-full" />
      <LoadingSeal />
    </PageContainer>
  );
}
