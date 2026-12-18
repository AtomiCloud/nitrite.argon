import { PageContainer } from '@/components/data/page-header';
import { LoadingSeal } from '@/components/brand/loading-seal';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * A plain page skeleton (title + a few blocks) with the seal in place on it, for routes with no skeleton of their
 * own (profile, register). The whole placeholder fades in after ~300ms (loading.css), so a fast load shows nothing,
 * and stays at least ~400ms once shown (route-loader-hold.tsx).
 *
 * Pages that can call notFound() (payment-methods, card/updated) must NOT use it as a route `loading.tsx`: a loading
 * boundary streams the shell first, so their disabled-feature 404 would become a 200. They keep the feature check
 * outside and put only the data request inside a <Suspense fallback={<GenericLoading />}>.
 */
export function GenericLoading({ className = 'max-w-3xl' }: { className?: string }) {
  return (
    <PageContainer className={className} enter={false}>
      <Skeleton className="h-10 w-56 rounded-lg" />
      <Skeleton className="h-4 w-72 max-w-full rounded-full" />
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
      <LoadingSeal />
    </PageContainer>
  );
}
