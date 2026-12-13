import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';
export default function Loading() {
  return (
    <PageContainer>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-64 w-full rounded-3xl" />
    </PageContainer>
  );
}
