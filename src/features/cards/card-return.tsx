'use client';
import { CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';
import { safeNext } from './hosted';
import type { SetupOutcome } from './save-flow';

/** Where the customer stands after coming back from Airwallex's hosted page. */
export type ReturnState = { kind: 'working' } | { kind: 'cancelled' } | SetupOutcome;

/**
 * The result of the hosted card page (`/payment-methods?setup=<id>`): confirming, saved, still confirming, or
 * "could not save" with a try-again that starts a new setup. `next` is the same-site page to continue to.
 */
export function CardReturn({
  state,
  next,
  onRetry,
}: {
  state: ReturnState;
  next?: string | null;
  onRetry: () => void;
}) {
  const t = useTranslations('cards.return');
  const to = safeNext(next) ?? '/schedules';
  const retry = (
    <Button className="mt-1 w-full sm:w-fit" variant="catch" onClick={onRetry} data-testid="card-return-retry">
      {t('tryAgain')}
    </Button>
  );

  if (state.kind === 'working') {
    return (
      <p
        role="status"
        data-testid="card-return"
        data-state="working"
        className="surface text-muted-foreground flex items-center gap-3 p-5 text-sm font-medium"
      >
        <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />
        {t('confirming')}
      </p>
    );
  }

  if (state.kind === 'saved') {
    return (
      <section
        role="status"
        data-testid="card-return"
        data-state="saved"
        className="bg-success-soft text-success-soft-foreground flex flex-col gap-4 rounded-[1.25rem] p-5 sm:flex-row sm:items-center"
      >
        <Mascot mood="cheer" className="mx-auto w-24 shrink-0 sm:mx-0" sizes="96px" />
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="font-display flex items-center gap-2 text-xl font-extrabold">
            <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
            {t('savedTitle')}
          </h2>
          <p className="text-sm">{t('savedBody')}</p>
          <Button asChild className="mt-1 w-full sm:w-fit" variant="catch">
            <Link href={to} data-testid="card-return-continue">
              {next && safeNext(next) ? t('continue') : t('toSchedules')}
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  const copy =
    state.kind === 'pending'
      ? { title: t('stillConfirming'), body: t('stillBody'), mood: 'loading' as const }
      : state.kind === 'cancelled'
        ? { title: t('cancelledTitle'), body: t('cancelledBody'), mood: 'worried' as const }
        : { title: t('failedTitle'), body: t('failedBody'), mood: 'worried' as const };
  return (
    <section
      role="alert"
      data-testid="card-return"
      data-state={state.kind}
      className="bg-danger-soft text-danger-soft-foreground ring-destructive/40 flex flex-col gap-4 rounded-[1.25rem] p-5 ring-2 sm:flex-row sm:items-center"
    >
      <Mascot mood={copy.mood} className="mx-auto w-24 shrink-0 sm:mx-0" sizes="96px" />
      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="font-display text-xl font-extrabold">{copy.title}</h2>
        <p className="text-sm">{copy.body}</p>
        {retry}
      </div>
    </section>
  );
}
