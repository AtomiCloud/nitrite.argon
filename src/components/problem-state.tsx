'use client';
import { RotateCw } from 'lucide-react';
import { Mascot } from '@/components/brand/mascot';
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
      <Mascot mood="worried" className="w-32" sizes="128px" />
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-extrabold">{problem.title || t('errorTitle')}</h1>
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
