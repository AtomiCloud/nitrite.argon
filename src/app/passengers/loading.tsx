import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageContainer className="max-w-3xl">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-11 w-full" />
      <div className="grid gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
    </PageContainer>
  );
}
