'use client';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { FAKE_CARDS } from './consent';
import { brandLabel } from './display';
import { ELEMENT_ID, FAKE_BRANDS, type CardSave } from './use-card-save';

const select = 'bg-card h-11 min-w-0 rounded-xl border-2 px-3 text-sm';

/** The "getting ready" line and the card form that <useCardSave/> drives; renders nothing while idle. */
export function CardEntryPanel({ save, bare = false }: { save: CardSave; bare?: boolean }) {
  const t = useTranslations('cards');
  const { phase, env, entry } = save;
  const entering = phase === 'entering' || phase === 'saving';

  return (
    <>
      {phase === 'preparing' ? (
        <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t('form.preparing')}
        </p>
      ) : null}

      {entering ? (
        <section
          className={cn('flex flex-col gap-4', bare ? '' : 'surface p-5 sm:p-7')}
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
                    value={save.fakeLast4}
                    disabled={phase === 'saving'}
                    onChange={e => save.setFakeLast4(e.target.value)}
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
                    value={save.fakeBrand}
                    disabled={phase === 'saving'}
                    onChange={e => save.setFakeBrand(e.target.value)}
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
              onClick={save.save}
              data-testid="save-card"
            >
              {phase === 'saving' ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {phase === 'saving' ? t('form.confirming') : t('form.save')}
            </Button>
            <Button variant="ghost" disabled={phase === 'saving'} onClick={save.reset}>
              {t('form.cancel')}
            </Button>
          </div>
        </section>
      ) : null}
    </>
  );
}
