'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { WalletPrincipalRes, WalletRes } from '@/lib/api/core/data-contracts';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import { makeTransferSchema } from './schema';
import { Balance, Filters, panel, useMoney } from './ui';

function Transfer({ kind, userId }: { kind: 'adminIn' | 'adminOut' | 'promo'; userId: string }) {
  const { t, money } = useMoney();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Dialog
      open={open}
      onOpenChange={v => {
        setOpen(v);
        setError('');
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">{t(`wallets.${kind}.trigger`)}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{t(`wallets.${kind}.title`)}</DialogTitle>
        <DialogDescription className="break-all">
          {t(`wallets.${kind}.descriptionBefore`)} {userId}
          {t(`wallets.${kind}.descriptionAfter`)}
        </DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={async e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const parsed = makeTransferSchema(t).safeParse(Object.fromEntries(data));
            if (!parsed.success) {
              setError(parsed.error.issues[0].message);
              return;
            }
            setBusy(true);
            setError('');
            const api = browserApi();
            const result = await callApi(
              () =>
                kind === 'adminIn'
                  ? api.vAdminInflowCreate(userId, '1.0', parsed.data)
                  : kind === 'adminOut'
                    ? api.vAdminOutflowCreate(userId, '1.0', parsed.data)
                    : api.vAdminPromoCreate(userId, '1.0', parsed.data),
              t(`wallets.${kind}.errorToast`),
            );
            setBusy(false);
            if (!result.ok) {
              setError(result.problem.detail ?? result.problem.title);
              return;
            }
            toast.success(t(`wallets.${kind}.successToast`, { amount: money(parsed.data.amount) }));
            setOpen(false);
            router.refresh();
          }}
        >
          <Label htmlFor={`amount-${kind}`}>{t('fields.amount')}</Label>
          <Input className="h-11" id={`amount-${kind}`} name="amount" inputMode="decimal" required />
          <Label htmlFor={`desc-${kind}`}>{t('fields.description')}</Label>
          <Input className="h-11" id={`desc-${kind}`} name="desc" minLength={2} maxLength={4096} required />
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <Button disabled={busy}>{busy ? t('actions.processing') : t('actions.confirm')}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function WalletList({ wallets }: { wallets: WalletPrincipalRes[] }) {
  const { t, money } = useMoney();
  return (
    <PageContainer className="pb-24 md:pb-10">
      <PageHeader title={t('account.wallets')} />
      <Filters fields={[{ name: 'search', label: t('wallets.list.searchPlaceholder') }]} />
      {wallets.length === 0 ? (
        <EmptyState title={t('wallets.list.notFound')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {wallets.map(w => (
            <section key={w.id} className={panel}>
              <p className="text-muted-foreground text-xs break-all">{w.id}</p>
              <Link className="mt-2 block break-all underline" href={`/users/${w.userId}`}>
                {w.userId}
              </Link>
              <dl className="mt-5 grid grid-cols-3 gap-3">
                {(['usable', 'bookingReserve', 'withdrawReserve'] as const).map(key => (
                  <div key={key}>
                    <dt className="text-muted-foreground text-xs">{t(`wallets.card.${key}`)}</dt>
                    <dd className="tabular mt-2 font-semibold">{money(w[key])}</dd>
                  </div>
                ))}
              </dl>
              <Button asChild className="mt-5" variant="outline">
                <Link href={`/wallets/${w.id}`}>{t('wallets.list.viewDetails')}</Link>
              </Button>
            </section>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
export function WalletView({ wallet, admin }: { wallet: WalletRes; admin: boolean }) {
  const { t } = useMoney();
  return (
    <PageContainer className="max-w-4xl pb-24 md:pb-10">
      <PageHeader title={t('wallets.detail.title')} description={wallet.user.username ?? wallet.principal.userId} />
      <Balance wallet={wallet.principal} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          className="surface group font-display flex items-center justify-between px-5 py-4 text-lg font-extrabold transition-transform hover:-translate-y-0.5"
          href={`/transactions?userId=${wallet.principal.userId}`}
        >
          {t('transactions.list.title')}
          <span
            aria-hidden="true"
            className="text-catch-deep dark:text-catch transition-transform group-hover:translate-x-1"
          >
            →
          </span>
        </Link>
        <Link
          className="surface group font-display flex items-center justify-between px-5 py-4 text-lg font-extrabold transition-transform hover:-translate-y-0.5"
          href={`/withdrawals?userId=${wallet.principal.userId}`}
        >
          {t('withdrawals.list.title')}
          <span
            aria-hidden="true"
            className="text-catch-deep dark:text-catch transition-transform group-hover:translate-x-1"
          >
            →
          </span>
        </Link>
      </div>
      {admin && (
        <section className={panel}>
          <h2 className="mb-4 font-extrabold">{t('wallets.card.account')}</h2>
          <Link className="text-sm break-all underline" href={`/users/${wallet.user.id}`}>
            {wallet.user.id}
          </Link>
          <div className="mt-4 flex flex-wrap gap-2">
            {(['adminIn', 'adminOut', 'promo'] as const).map(kind => (
              <Transfer key={kind} kind={kind} userId={wallet.user.id ?? wallet.principal.userId ?? ''} />
            ))}
          </div>
        </section>
      )}
    </PageContainer>
  );
}
