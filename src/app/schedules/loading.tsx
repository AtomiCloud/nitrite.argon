import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="bg-[image:var(--hero)]">
        <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-6 pb-8 md:pt-10">
          <Skeleton className="h-8 w-48 bg-white/20" />
          <Skeleton className="h-20 w-full rounded-2xl bg-white/30" />
          <Skeleton className="h-14 w-full rounded-xl bg-white/20" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
