import { LoadingSeal } from '@/components/brand/loading-seal';
import { Skeleton } from '@/components/ui/skeleton';
export default function Loading() {
  return (
    <div className="mx-auto grid min-h-dvh max-w-7xl gap-6 p-6">
      <Skeleton className="h-12 w-64" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-96 w-full" />
      <LoadingSeal />
    </div>
  );
}
