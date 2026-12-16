'use client';
import { CreditCard, Loader2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
import { brandLabel, expiryLabel, isOnFile, STATUS_TONE } from './display';
import type { SavedCard } from './model';
import { CardEntryPanel } from './card-entry-panel';
import { useCardSave } from './use-card-save';

/** The saved card, with its status (incl. why it was declined), add/replace, remove and "I have updated my card". */
export function CardView({ initial, env, api }: { initial: SavedCard | null; env: AirwallexEnv; api?: CardApi }) {
  const t = useTranslations('cards');
  const router = useRouter();
  const [client] = useState<CardApi>(() => api ?? cardApi());
  const [card, setCard] = useState<SavedCard | null>(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const save = useCardSave({
    env,
    api: client,
    onSaved: saved => {
      setCard(saved);
      toast.success(t('form.saved'));
      router.refresh();
    },
  });

  function begin() {
    setError('');
    return save.begin();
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
    <PageContainer className="max-w-2xl pb-24 md:pb-10">
      <PageHeader eyebrow={t('eyebrow')} title={t('pageTitle')} description={t('description')} />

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
              <Button className="mt-1 w-full sm:w-fit" variant="catch" disabled={busy} onClick={reactivate}>
                {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {busy ? t('invalid.reactivating') : t('invalid.reactivate')}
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
              <CreditCard className="size-4" aria-hidden="true" />
              {brandLabel(onFile.brand) ?? t('card.fallbackBrand')}
            </span>
            <StatusBadge tone={STATUS_TONE[onFile.status]}>{t(`status.${onFile.status}`)}</StatusBadge>
          </div>
          <p
            className="font-display tabular text-3xl font-extrabold tracking-tight sm:text-4xl"
            data-testid="card-last4"
          >
            {t('card.ending', { last4: onFile.last4 ?? '••••' })}
          </p>
          {expiryLabel(onFile.expMonth, onFile.expYear) ? (
            <p className="text-muted-foreground text-sm">
              {t('card.expires', { date: expiryLabel(onFile.expMonth, onFile.expYear) ?? '' })}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 border-t pt-5">
            <Button variant="outline" disabled={save.phase !== 'idle'} onClick={begin}>
              {t('actions.replace')}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setRemoveOpen(true)}>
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
            <DialogTitle>{t('remove.title')}</DialogTitle>
            <DialogDescription>{t('remove.body')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" disabled={busy} onClick={() => setRemoveOpen(false)}>
              {t('remove.cancel')}
            </Button>
            <Button variant="destructive" disabled={busy} onClick={remove} data-testid="confirm-remove">
              {busy ? t('remove.removing') : t('remove.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
