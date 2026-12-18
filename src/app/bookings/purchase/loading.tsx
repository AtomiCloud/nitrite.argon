import { LoadingSeal } from '@/components/brand/loading-seal';
import { Skeleton } from '@/components/ui/skeleton';

/** Checkout skeleton: back link + title, then trip/passenger cards beside the cost summary (checkout.tsx). */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-32 md:pt-8 md:pb-12">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="mt-3 mb-6 h-8 w-40" />
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_22rem] md:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
      <LoadingSeal />
    </div>
  );
}
