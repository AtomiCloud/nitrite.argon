import { Skeleton } from '@/components/ui/skeleton';

/** Confirmation skeleton: round check icon, heading, summary card (success/page.tsx). */
export default function Loading() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-8 px-4 py-12 md:py-20" aria-busy="true">
      <Skeleton className="size-20 rounded-full" />
      <div className="flex w-full flex-col items-center gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );
}
