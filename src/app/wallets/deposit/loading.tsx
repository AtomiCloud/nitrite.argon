import { LoadingSeal } from '@/components/brand/loading-seal';
import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';
export default function Loading() {
  return (
    <PageContainer className="max-w-2xl pb-24 md:pb-10" enter={false}>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-64 w-full rounded-3xl" />
      <LoadingSeal />
    </PageContainer>
  );
}
