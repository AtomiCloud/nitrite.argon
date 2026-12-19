'use client';
import { ArrowLeft, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { Mascot } from '@/components/brand/mascot';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { problemMessage, type Failure } from '@/lib/api/problem';

/**
 * Full-width failure state for a page whose data did not load. It stays inside the app frame (Snowflake ref):
 * Retry is the main action and there is always a way out next to it (the page's parent, "Go home" by default).
 */
export function ProblemState({
  problem,
  backHref = '/',
  backLabel,
}: {
  problem: Failure;
  /** where "back" goes: the page's parent, e.g. /bookings */
  backHref?: string;
  /** label of the way out; defaults to "Go home" */
  backLabel?: string;
}) {
  const t = useTranslations('system');
  const ta = useTranslations('actions');
  const tb = useTranslations('busy');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div
      role="alert"
      data-testid="problem-state"
      className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center"
    >
      <Mascot mood="worried" className="w-40 md:w-48" sizes="192px" />
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-extrabold text-balance">{problem.title || t('errorTitle')}</h1>
        <p className="text-muted-foreground text-sm">{problemMessage(problem)}</p>
        {problem.traceId && problem.traceId !== 'local' ? (
          <p className="text-muted-foreground font-mono text-xs">trace {problem.traceId}</p>
        ) : null}
      </div>
      <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row">
        <Button
          onClick={() => start(() => router.refresh())}
          loading={pending}
          loadingLabel={tb('retrying')}
          className="max-sm:min-h-11"
        >
          <RotateCw />
          {ta('retry')}
        </Button>
        <Button asChild variant="outline" className="max-sm:min-h-11">
          <Link href={backHref}>
            <ArrowLeft />
            {backLabel ?? t('home')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
