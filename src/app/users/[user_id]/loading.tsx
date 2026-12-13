import { PageContainer } from '@/components/data/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageContainer wide>
      <div aria-busy="true" className="flex flex-col gap-6">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
