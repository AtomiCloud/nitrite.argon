'use client';
import { CreditCard, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { problemMessage } from '@/lib/api/problem';
import { sdkEnv, type AirwallexEnv } from '@/lib/env.shared';
import { cn } from '@/lib/utils';
import { cardApi, type CardApi } from './api';
import { airwallexEntry, fakeEntry, FAKE_CARDS, type AirwallexSdk, type CardEntry } from './consent';
import { brandLabel, expiryLabel, isOnFile, STATUS_TONE } from './display';
import type { CardSetup, SavedCard } from './model';
import { finishSetup } from './save-flow';

type Phase = 'idle' | 'preparing' | 'entering' | 'saving';

const ELEMENT_ID = 'awx-card-element';
const FAKE_BRANDS = ['visa', 'mastercard', 'amex'] as const;
const select = 'bg-card h-11 min-w-0 rounded-xl border-2 px-3 text-sm';

/** The saved card, with its status (incl. why it was declined), add/replace, remove and "I have updated my card". */
export function CardView({ initial, env, api }: { initial: SavedCard | null; env: AirwallexEnv; api?: CardApi }) {
  const t = useTranslations('cards');
  const router = useRouter();
  const client = useRef<CardApi>(api ?? cardApi());
  const [card, setCard] = useState<SavedCard | null>(initial);
  const [phase, setPhase] = useState<Phase>('idle');
  const [setup, setSetup] = useState<CardSetup | null>(null);
  const [entry, setEntry] = useState<CardEntry | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [fakeLast4, setFakeLast4] = useState<string>(FAKE_CARDS[0]);
  const [fakeBrand, setFakeBrand] = useState<string>(FAKE_BRANDS[0]);
  const entryRef = useRef<CardEntry | null>(null);
  useEffect(() => {
    entryRef.current = entry;
  }, [entry]);

  // the real Airwallex card element is mounted once its container is in the page
  useEffect(() => {
    if (phase !== 'entering' || env === 'fake' || !setup) return;
    let active = true;
    (async () => {
      try {
        const mod = await import('airwallex-payment-elements');
        const sdk = await mod.default.loadAirwallex({ env: sdkEnv(env) });
        if (!sdk) throw new Error('sdk');
        const made = airwallexEntry(sdk as unknown as AirwallexSdk, sdkEnv(env), `#${ELEMENT_ID}`, {
          sdk: t('errors.sdk'),
          create: t('errors.create'),
        });
        if (!active) {
          if (made.ok) made.data.destroy();
          return;
        }
        if (!made.ok) throw new Error(made.problem.message);
        setEntry(made.data);
      } catch {
        if (!active) return;
        setError(t('errors.sdk'));
        setPhase('idle');
      }
    })();
    return () => {
      active = false;
    };
  }, [phase, env, setup, t]);

  useEffect(() => () => entryRef.current?.destroy(), []);

  function reset() {
    entry?.destroy();
    setEntry(null);
    setSetup(null);
    setPhase('idle');
  }

  async function begin() {
    setError('');
    setPhase('preparing');
    const r = await client.current.setup(t('errors.setup'));
    if (!r.ok) {
      setError(problemMessage(r.problem));
      setPhase('idle');
      return;
    }
    setSetup(r.data);
    setPhase('entering');
  }

  async function save() {
    if (!setup) return;
    const source =
      env === 'fake' ? fakeEntry(fakeLast4, fakeBrand, { sdk: t('errors.sdk'), create: t('errors.create') }) : entry;
    if (!source) return;
    setError('');
    setPhase('saving');
    const consent = await source.createConsent(setup);
    if (!consent.ok) {
      setError(problemMessage(consent.problem));
      setPhase('entering');
      return;
    }
    const done = await finishSetup(client.current, setup.setupId, consent.data, {
      complete: t('errors.complete'),
      poll: t('errors.poll'),
      notActive: t('errors.notActive'),
      timeout: t('errors.timeout'),
    });
    if (!done.ok) {
      setError(problemMessage(done.problem));
      // the consent is spent: ask for a fresh setup before another try
      reset();
      return;
    }
    setCard(done.data);
    reset();
    toast.success(t('form.saved'));
    router.refresh();
  }

  async function reactivate() {
    setBusy(true);
    setError('');
    const r = await client.current.reactivate(t('errors.reactivate'));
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
    const r = await client.current.remove(t('errors.remove'));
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
  const entering = phase === 'entering' || phase === 'saving';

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
            <Button variant="outline" disabled={phase !== 'idle'} onClick={begin}>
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
          {phase === 'idle' ? (
            <Button className="mt-2" variant="catch" size="lg" onClick={begin}>
              {t('actions.add')}
            </Button>
          ) : null}
        </section>
      )}

      {phase === 'preparing' ? (
        <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t('form.preparing')}
        </p>
      ) : null}

      {entering ? (
        <section
          className="surface flex flex-col gap-4 p-5 sm:p-7"
          data-testid="card-form"
          aria-label={t('form.title')}
        >
          <h2 className="font-display text-xl font-extrabold">{t('form.title')}</h2>
          {env === 'fake' ? (
            <div className="flex flex-col gap-3" data-testid="fake-card-form">
              <p className="bg-warning-soft text-warning-soft-foreground rounded-lg px-3 py-2 text-sm font-medium">
                {t('form.fake.title')} · {t('form.fake.note')}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="fake-last4">{t('form.fake.card')}</Label>
                  <select
                    id="fake-last4"
                    className={select}
                    value={fakeLast4}
                    disabled={phase === 'saving'}
                    onChange={e => setFakeLast4(e.target.value)}
                  >
                    {FAKE_CARDS.map(c => (
                      <option key={c} value={c}>
                        {t(`form.fake.outcome.${c}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="fake-brand">{t('form.fake.brand')}</Label>
                  <select
                    id="fake-brand"
                    className={select}
                    value={fakeBrand}
                    disabled={phase === 'saving'}
                    onChange={e => setFakeBrand(e.target.value)}
                  >
                    {FAKE_BRANDS.map(b => (
                      <option key={b} value={b}>
                        {brandLabel(b)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div
              id={ELEMENT_ID}
              role="group"
              aria-label={t('form.elementLabel')}
              className={cn('min-h-24 rounded-xl border-2 p-3', !entry && 'animate-pulse')}
            />
          )}
          <p className="text-muted-foreground flex items-start gap-2 text-xs">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t('form.secure')}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="catch"
              disabled={phase === 'saving' || (env !== 'fake' && !entry)}
              onClick={save}
              data-testid="save-card"
            >
              {phase === 'saving' ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {phase === 'saving' ? t('form.confirming') : t('form.save')}
            </Button>
            <Button variant="ghost" disabled={phase === 'saving'} onClick={reset}>
              {t('form.cancel')}
            </Button>
          </div>
        </section>
      ) : null}

      {error ? (
        <p role="alert" className="text-destructive text-sm" data-testid="card-error">
          {error}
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
