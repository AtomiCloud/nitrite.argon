'use client';
import { CheckCircle2, CreditCard, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { Button } from '@/components/ui/button';
import { problemMessage } from '@/lib/api/problem';
import { cardApi, type CardApi } from './api';
import { brandLabel, expiryLabel } from './display';
import type { ReactivationPreview } from './model';

interface Props {
  /** The emailed one-time token; null when the link had none. */
  token: string | null;
  preview: ReactivationPreview | null;
  /** Test seam; the page uses the real browser client. */
  client?: CardApi;
}

/**
 * The email landing page. The card is shown read-only; reactivation is an explicit submission,
 * never a side effect of opening the link.
 */
export function CardUpdated({ token, preview, client }: Props) {
  const t = useTranslations('cards');
  const [api] = useState(() => client ?? cardApi());
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    if (!token) return;
    setBusy(true);
    setError('');
    const r = await api.reactivateWithToken(token, t('errors.reactivate'));
    setBusy(false);
    if (!r.ok) {
      setError(problemMessage(r.problem));
      return;
    }
    setDone(true);
  }

  const brand = brandLabel(preview?.brand ?? null) ?? t('card.fallbackBrand');
  const expiry = expiryLabel(preview?.expMonth ?? null, preview?.expYear ?? null);

  return (
    <PageContainer className="max-w-xl pb-24 md:pb-10">
      <PageHeader eyebrow={t('eyebrow')} title={t('landing.title')} description={t('landing.description')} />
      {token === null ? (
        <p role="alert" className="text-sm font-medium" data-testid="landing-no-token">
          {t('landing.noToken')}
        </p>
      ) : done ? (
        <section className="flex flex-col gap-4" role="status" data-testid="landing-done">
          <p className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="size-5" aria-hidden="true" />
            {t('invalid.reactivated')}
          </p>
          <Button asChild variant="outline">
            <Link href="/payment-methods">{t('landing.manage')}</Link>
          </Button>
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          {preview ? (
            <div className="bg-card flex items-center gap-3 rounded-2xl p-5" data-testid="landing-card">
              <CreditCard className="size-5" aria-hidden="true" />
              <div>
                <p className="font-medium">
                  {brand} {t('card.ending', { last4: preview.last4 ?? '••••' })}
                </p>
                {expiry ? <p className="text-muted-foreground text-sm">{t('card.expires', { date: expiry })}</p> : null}
              </div>
            </div>
          ) : null}
          <p className="text-muted-foreground text-sm">{t('landing.confirmBody')}</p>
          {error ? (
            <p role="alert" className="text-danger-soft-foreground text-sm font-medium" data-testid="landing-error">
              {error}
            </p>
          ) : null}
          <Button onClick={confirm} disabled={busy} data-testid="landing-confirm">
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {busy ? t('invalid.reactivating') : t('invalid.reactivate')}
          </Button>
        </section>
      )}
    </PageContainer>
  );
}
