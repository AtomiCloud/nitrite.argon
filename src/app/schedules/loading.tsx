import { LoadingSeal } from '@/components/brand/loading-seal';
import { RowSkeleton } from '@/components/data/row-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

/** Schedules: the navy header block (date + direction), then the departure rows in their ink frame. */
export default function Loading() {
  return (
    <div className="flex min-h-dvh flex-col gap-6">
      <div className="bg-block">
        <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-7 pb-10 md:pt-12">
          <Skeleton className="h-10 w-64 bg-white/20" />
          <Skeleton className="h-20 w-full rounded-2xl bg-white/30" />
          <Skeleton className="h-14 w-full rounded-xl bg-white/20" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl px-4">
        <RowSkeleton rows={5} />
      </div>
      {/* below the navy header block, on the paper of the list (the seal reads on paper, not on navy) */}
      <LoadingSeal className="top-[300px] md:top-[330px]" />
    </div>
  );
}
