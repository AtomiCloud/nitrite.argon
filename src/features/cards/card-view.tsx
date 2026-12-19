'use client';
import { CircleAlert, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Mascot } from '@/components/brand/mascot';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { StatusBadge } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { problemMessage } from '@/lib/api/problem';
import type { AirwallexEnv } from '@/lib/env.shared';
import { cardApi, type CardApi } from './api';
import { CardBrand, MaskedNumber } from './card-brand';
import { brandLabel, cardExpiresSoon, expiryLabel, isOnFile, STATUS_TONE } from './display';
import type { SavedCard } from './model';
import { CardEntryPanel } from './card-entry-panel';
import { CardLoadingScreen } from './card-loading-screen';
import { CardReturn, type ReturnState } from './card-return';
import { type AirwallexSdk, type HostedReturn } from './hosted';
import { completeSetup } from './save-flow';
import { returnPhase } from './save-phase';
import { useCardSave } from './use-card-save';

/** The saved card, with its status (incl. why it was declined), add/replace, remove and "I have updated my card". */
export function CardView({
  initial,
  env,
  api,
  returning = null,
  loadSdk,
}: {
  initial: SavedCard | null;
  env: AirwallexEnv;
  api?: CardApi;
  returning?: HostedReturn | null;
  /** tests replace the Airwallex SDK (the dev-only hosted stub page) */
  loadSdk?: () => Promise<AirwallexSdk>;
}) {
  const t = useTranslations('cards');
  const router = useRouter();
  const [client] = useState<CardApi>(() => api ?? cardApi());
  const [card, setCard] = useState<SavedCard | null>(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [now] = useState(() => new Date());
  const save = useCardSave({ env, api: client, loadSdk });
  const [back, setBack] = useState<HostedReturn | null>(returning);
  const [outcome, setOutcome] = useState<ReturnState | null>(
    returning ? (returning.cancelled ? { kind: 'cancelled' } : { kind: 'working' }) : null,
  );
  // the return page reads ?setup once per load: a second run (dev strict mode) would only repeat a safe call
  const started = useRef(false);
  useEffect(() => {
    if (!returning || returning.cancelled || started.current) return;
    started.current = true;
    void (async () => {
      const done = await completeSetup(client, returning.setupId, {
        complete: t('errors.complete'),
        poll: t('errors.poll'),
        notActive: t('errors.notActive'),
      });
      setOutcome(done);
      if (done.kind === 'saved') {
        setCard(done.card);
        toast.success(t('form.saved'));
        router.refresh();
      }
    })();
  }, [returning, client, router, t]);
  // the result is on screen: drop ?setup so a reload does not confirm the same setup again
  useEffect(() => {
    if (outcome && outcome.kind !== 'working') window.history.replaceState(null, '', '/payment-methods');
  }, [outcome]);

  function begin() {
    setError('');
    setOutcome(null);
    return save.begin(back?.next ?? undefined);
  }

  async function reactivate() {
    setBusy(true);
    setError('');
    const r = await client.reactivate(t('errors.reactivate'));
    setBusy(false);
    if (!r.ok) {
      setError(problemMessage(r.problem));
      return;
    }
    setCard(r.data);
    toast.success(t('invalid.reactivated'));
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const r = await client.remove(t('errors.remove'));
    setBusy(false);
    setRemoveOpen(false);
    if (!r.ok) {
      setError(problemMessage(r.problem));
      return;
    }
    setCard(null);
    toast.info(t('remove.done'));
    router.refresh();
  }

  const onFile = isOnFile(card) ? card : null;
  const invalid = onFile?.status === 'Invalid';

  return (
    <>
      {/* "Saving your card…" sits OUTSIDE the animated PageContainer: its transform would otherwise shrink the fixed
          overlay (header and tab bar visible and hittable) until the portal mounts, and the server render has no portal */}
      {outcome && returnPhase(outcome) === 'saving' ? <CardLoadingScreen kind="saving" /> : null}
      <PageContainer className="max-w-2xl pb-24 md:pb-10">
        <PageHeader eyebrow={t('eyebrow')} title={t('pageTitle')} description={t('description')} />

        {outcome && outcome.kind !== 'working' ? (
          <CardReturn state={outcome} next={back?.next} onRetry={begin} />
        ) : null}

        {invalid && onFile ? (
          <section
            role="alert"
            data-testid="card-invalid"
            className="bg-danger-soft text-danger-soft-foreground ring-destructive/40 flex flex-col gap-4 rounded-[1.25rem] p-5 ring-2 sm:flex-row sm:items-center"
          >
            <Mascot mood="worried" className="mx-auto w-24 shrink-0 sm:mx-0" sizes="96px" />
            <div className="flex min-w-0 flex-col gap-2">
              <h2 className="font-display text-xl font-extrabold">{t('invalid.title')}</h2>
              <p className="text-sm">{t('invalid.body')}</p>
              {onFile.invalidReason ? (
                <p className="text-sm font-medium" data-testid="card-invalid-reason">
                  {t('invalid.reason', { reason: onFile.invalidReason })}
                </p>
              ) : null}
              {onFile.canReactivate ? (
                <Button
                  className="mt-1 w-full sm:w-fit"
                  variant="catch"
                  loading={busy}
                  loadingLabel={t('invalid.reactivating')}
                  onClick={reactivate}
                >
                  {t('invalid.reactivate')}
                </Button>
              ) : (
                <p className="text-sm font-medium">{t('invalid.usedUp')}</p>
              )}
            </div>
          </section>
        ) : null}

        {onFile ? (
          <section
            className="surface flex flex-col gap-5 p-5 sm:p-7"
            data-testid="saved-card"
            aria-label={t('card.label')}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
                <CardBrand brand={onFile.brand} />
                {brandLabel(onFile.brand) ?? t('card.fallbackBrand')}
              </span>
              <StatusBadge tone={STATUS_TONE[onFile.status]}>{t(`status.${onFile.status}`)}</StatusBadge>
            </div>
            <p
              className="font-display tabular text-3xl font-extrabold tracking-tight sm:text-4xl"
              data-testid="card-last4"
            >
              <MaskedNumber last4={onFile.last4} />
            </p>
            {expiryLabel(onFile.expMonth, onFile.expYear) ? (
              cardExpiresSoon(onFile, now) && !invalid ? (
                <p
                  className="bg-warning-soft text-warning-soft-foreground flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-medium"
                  data-testid="card-expiring-soon"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {t('card.expiresSoon', { date: expiryLabel(onFile.expMonth, onFile.expYear) ?? '' })}
                </p>
              ) : (
                <p className="text-muted-foreground text-sm">
                  {t('card.expires', { date: expiryLabel(onFile.expMonth, onFile.expYear) ?? '' })}
                </p>
              )
            ) : null}
            <div className="flex flex-wrap gap-2 border-t pt-5">
              <Button variant="outline" disabled={save.phase !== 'idle'} onClick={begin}>
                {t('actions.replace')}
              </Button>
              <Button
                variant="ghost"
                className="text-destructive hover:bg-danger-soft hover:text-destructive"
                disabled={busy}
                aria-haspopup="dialog"
                onClick={() => setRemoveOpen(true)}
              >
                <Trash2 aria-hidden="true" />
                {t('actions.remove')}
              </Button>
            </div>
          </section>
        ) : (
          <section className="surface flex flex-col items-center gap-3 p-7 text-center" data-testid="no-card">
            <Mascot mood="sleepy" className="w-32" sizes="128px" />
            <h2 className="font-display text-2xl font-extrabold">{t('empty.title')}</h2>
            <p className="text-muted-foreground max-w-sm text-sm">{t('empty.body')}</p>
            {save.phase === 'idle' ? (
              <Button className="mt-2" variant="catch" size="lg" onClick={begin}>
                {t('actions.add')}
              </Button>
            ) : null}
          </section>
        )}

        <CardEntryPanel save={save} />

        {save.error || error ? (
          <p role="alert" className="text-destructive text-sm" data-testid="card-error">
            {save.error || error}
          </p>
        ) : null}

        <p className="text-muted-foreground text-sm" data-testid="card-agreement">
          {t('agreement')}
        </p>

        <Dialog open={removeOpen} onOpenChange={o => !busy && setRemoveOpen(o)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {onFile
                  ? t('remove.titleNamed', {
                      brand: brandLabel(onFile.brand) ?? t('card.fallbackBrand'),
                      last4: onFile.last4 ?? '••••',
                    })
                  : t('remove.title')}
              </DialogTitle>
              <DialogDescription>{t('remove.body')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" disabled={busy} onClick={() => setRemoveOpen(false)}>
                {t('remove.cancel')}
              </Button>
              <Button
                variant="destructive"
                loading={busy}
                loadingLabel={t('remove.removing')}
                onClick={remove}
                data-testid="confirm-remove"
              >
                {t('remove.confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageContainer>
    </>
  );
}
