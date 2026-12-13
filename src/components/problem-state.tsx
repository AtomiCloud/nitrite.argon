'use client';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { problemMessage, type ProblemDetails } from '@/lib/api/problem';

/** Full-width failure state for a page whose data did not load. */
export function ProblemState({ problem }: { problem: ProblemDetails }) {
  const t = useTranslations('system');
  const ta = useTranslations('actions');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <span className="bg-danger-soft text-danger-soft-foreground flex size-14 items-center justify-center rounded-full">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{problem.title || t('errorTitle')}</h1>
        <p className="text-muted-foreground text-sm">{problemMessage(problem)}</p>
        {problem.traceId && problem.traceId !== 'local' ? (
          <p className="text-muted-foreground font-mono text-xs">trace {problem.traceId}</p>
        ) : null}
      </div>
      <Button onClick={() => start(() => router.refresh())} disabled={pending}>
        <RotateCw className={pending ? 'animate-spin' : undefined} />
        {ta('retry')}
      </Button>
    </div>
  );
}
