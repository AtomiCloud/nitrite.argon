'use client';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { RowCell, RowHead, RowHeadCell, RowItem, RowLink, RowList } from '@/components/data/row-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { TransferKind, WalletPrincipalRes, WalletRes } from './model';
import { moneyApi } from './api';
import { makeTransferSchema } from './schema';
import { Balance, FilterResults, FilterScope, Filters, panel, useMoney } from './ui';

function Transfer({ kind, userId }: { kind: TransferKind; userId: string }) {
  const { t, money } = useMoney();
  const tb = useTranslations('busy');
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
            if (busy) return;
            const data = new FormData(e.currentTarget);
            const parsed = makeTransferSchema(t).safeParse(Object.fromEntries(data));
            if (!parsed.success) {
              setError(parsed.error.issues[0].message);
              return;
            }
            setBusy(true);
            setError('');
            const result = await moneyApi().transfer(kind, userId, parsed.data, t(`wallets.${kind}.errorToast`));
            setBusy(false);
            if (!result.ok) {
              setError(result.problem.message);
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
          <Button loading={busy} loadingLabel={tb('confirming')}>
            {t('actions.confirm')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
const BALANCES = ['usable', 'bookingReserve', 'withdrawReserve'] as const;
export function WalletList({ wallets }: { wallets: WalletPrincipalRes[] }) {
  const { t, money } = useMoney();
  return (
    <PageContainer className="pb-24 md:pb-10">
      <PageHeader title={t('account.wallets')} />
      <FilterScope>
        <Filters
          fields={[{ name: 'search', label: t('money.filters.search'), placeholder: t('money.filters.walletExample') }]}
        />
        <FilterResults>
          {wallets.length === 0 ? (
            <EmptyState title={t('wallets.list.notFound')} />
          ) : (
            <RowList
              cols="minmax(0,1.6fr) repeat(3,minmax(0,0.8fr)) auto"
              label={t('account.wallets')}
              data-testid="wallet-list"
              head={
                <RowHead>
                  <RowHeadCell>{t('money.colWallet')}</RowHeadCell>
                  {BALANCES.map(key => (
                    <RowHeadCell key={key} align="end">
                      {t(`wallets.card.${key}`)}
                    </RowHeadCell>
                  ))}
                  <RowHeadCell />
                </RowHead>
              }
            >
              {wallets.map(w => (
                <RowItem key={w.id} data-testid="wallet-row">
                  <RowCell area="title" interactive className="flex flex-col gap-0.5">
                    <RowLink href={`/wallets/${w.id}`} className="font-mono text-sm font-semibold break-all">
                      {w.id}
                    </RowLink>
                    <Link
                      className="text-muted-foreground relative z-[1] w-fit text-xs break-all hover:underline"
                      href={`/users/${w.userId}`}
                    >
                      {w.userId}
                    </Link>
                  </RowCell>
                  {BALANCES.map((key, i) => (
                    <RowCell
                      key={key}
                      area={i === 0 ? 'sub' : i === 1 ? 'meta' : 'tags'}
                      align="end"
                      // zinc's labels are all caps: read them in sentence case on phones
                      label={
                        <span className="inline-block lowercase first-letter:uppercase">
                          {t(`wallets.card.${key}`)}
                        </span>
                      }
                      className={
                        i === 0
                          ? 'font-display text-lg font-extrabold max-lg:mt-1.5 lg:text-base'
                          : 'text-sm max-lg:mt-0.5'
                      }
                    >
                      <span className="tabular">{money(w[key])}</span>
                    </RowCell>
                  ))}
                  <RowCell area="value" align="end" className="max-lg:self-center">
                    <ChevronRight className="text-muted-foreground size-5 lg:size-4" aria-hidden="true" />
                    <span className="sr-only">{t('wallets.list.viewDetails')}</span>
                  </RowCell>
                </RowItem>
              ))}
            </RowList>
          )}
        </FilterResults>
      </FilterScope>
    </PageContainer>
  );
}
export function WalletView({
  wallet,
  admin,
  canTopUp = true,
  canWithdraw = true,
}: {
  wallet: WalletRes;
  admin: boolean;
  /** zinc Payment/features */
  canTopUp?: boolean;
  canWithdraw?: boolean;
}) {
  const { t } = useMoney();
  return (
    <PageContainer className="max-w-4xl pb-24 md:pb-10">
      <PageHeader title={t('wallets.detail.title')} description={wallet.user.username ?? wallet.principal.userId} />
      <Balance wallet={wallet.principal} canTopUp={canTopUp} canWithdraw={canWithdraw} />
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
