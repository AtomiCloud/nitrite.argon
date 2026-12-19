'use client';
import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import type { PaymentPrincipalRes } from '@/lib/api/core/data-contracts';
import { formatMoney } from '@/lib/i18n/format';
import { shortenId } from './ids';
import { LoaderBlock } from '@/components/brand/brand-loader';

const PAGE = 20;

/** The Airwallex payment-intent states staff see, each with plain words in every locale. */
export const PAYMENT_STATUSES = [
  'SUCCEEDED',
  'CANCELLED',
  'REQUIRES_PAYMENT_METHOD',
  'REQUIRES_CUSTOMER_ACTION',
  'REQUIRES_CAPTURE',
  'PENDING',
] as const;
type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
const known = (s: string): s is PaymentStatus => (PAYMENT_STATUSES as readonly string[]).includes(s);

/** A state Airwallex adds later, before it has words of its own: REQUIRES_PAYMENT_METHOD -> Requires payment method */
export function statusLabel(status: string): string {
  const s = status.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// SUCCEEDED = money captured; CANCELLED = dead intent; anything else is an
// in-flight Airwallex state (REQUIRES_PAYMENT_METHOD, ...) shown as pending.
const TONE: Record<string, Tone> = { SUCCEEDED: 'success', CANCELLED: 'danger' };

/**
 * Admin evidence card: every gateway payment on the user's wallet (zinc
 * GET /Payment?WalletId=, newest-updated first). Load-more by Skip; a full
 * page implies more may exist. Port of argon Payments/UserPayments.svelte.
 */
export function UserPayments({ walletId }: { walletId: string }) {
  const t = useTranslations('admin.users.paymentsCard');
  const tAct = useTranslations('actions');
  const tb = useTranslations('busy');
  const f = useFormat();
  const [payments, setPayments] = useState<PaymentPrincipalRes[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const count = useRef(0);
  const started = useRef(false);
  const inflight = useRef(false);

  const load = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    setLoading(true);
    const r = await callApi(
      () => browserApi().vPaymentDetail('1', { WalletId: walletId, Limit: PAGE, Skip: count.current }),
      t('loadError'),
    );
    inflight.current = false;
    setLoading(false);
    if (!r.ok) {
      console.error(r.problem);
      setFailed(true);
      toast.error(t('loadError'));
      return;
    }
    setFailed(false);
    // zinc orders LastUpdated DESC before Skip/Take, but a payment updated
    // between pages shifts rows: drop rows we already hold (keys must be unique).
    setPayments(prev => {
      const seen = new Set(prev.map(p => p.id));
      const next = [...prev, ...r.data.filter(p => !seen.has(p.id))];
      count.current = next.length;
      return next;
    });
    setHasMore(r.data.length === PAGE);
  }, [walletId, t]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load();
  }, [load]);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.info(t('copied'));
    } catch (e) {
      console.error(e);
    }
  }

  const idButton = (id: string) => (
    <button
      type="button"
      title={id}
      onClick={() => copy(id)}
      className="focus-visible:ring-ring hover:bg-accent -mx-1 inline-flex min-h-11 items-center gap-1 rounded px-1 font-mono text-xs focus-visible:ring-2 focus-visible:outline-none md:min-h-8"
    >
      {shortenId(id)}
      <Copy className="text-muted-foreground size-3" aria-hidden="true" />
      <span className="sr-only">{t('copied')}</span>
    </button>
  );

  const columns: Column<PaymentPrincipalRes>[] = [
    {
      key: 'date',
      header: t('colDate'),
      cell: p => <span className="whitespace-nowrap">{f.dateTime(p.createdAt)}</span>,
    },
    { key: 'id', header: t('colPaymentId'), cell: p => idButton(p.id) },
    {
      key: 'ref',
      header: t('colReference'),
      cell: p =>
        p.externalReference ? idButton(p.externalReference) : <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'amount',
      header: t('colAmount'),
      align: 'right',
      cell: p => (
        <span className="whitespace-nowrap">{formatMoney(p.amount, f.locale, { currency: p.currency ?? 'SGD' })}</span>
      ),
    },
    {
      key: 'captured',
      header: t('colCaptured'),
      align: 'right',
      cell: p => (
        <span className="whitespace-nowrap">
          {formatMoney(p.capturedAmount, f.locale, { currency: p.currency ?? 'SGD' })}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('colStatus'),
      cell: p =>
        p.status ? (
          <StatusBadge tone={TONE[p.status] ?? 'warning'}>
            {known(p.status) ? t(`status.${p.status}`) : statusLabel(p.status)}
          </StatusBadge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      {/* busy only while refreshing rows already shown: the first-load status below must be announced at once */}
      <CardContent className="flex flex-col gap-4" aria-busy={(loading && payments.length > 0) || undefined}>
        {payments.length === 0 && loading && !failed ? (
          <LoaderBlock label={tAct('loading')} />
        ) : payments.length === 0 && failed ? (
          <div className="flex flex-col items-start gap-2" role="alert">
            <p className="text-destructive text-sm">{t('loadError')}</p>
            <Button variant="outline" size="sm" loading={loading} loadingLabel={tb('retrying')} onClick={() => load()}>
              {tAct('retry')}
            </Button>
          </div>
        ) : (
          <DataTable
            rows={payments}
            columns={columns}
            rowKey={p => p.id}
            caption={t('title')}
            empty={<EmptyState title={t('empty')} />}
          />
        )}
        {hasMore ? (
          <div className="flex justify-center">
            <Button variant="outline" loading={loading} loadingLabel={tb('loading')} onClick={() => load()}>
              {t('loadMore')}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
