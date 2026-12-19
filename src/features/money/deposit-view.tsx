'use client';
import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowUpRight, Delete, ShieldCheck } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { FeeRes, WalletPrincipalRes } from './model';
import { moneyApi } from './api';
import { roundToEvenCents } from '@/lib/api/rounding';
import { calcFee, describeFee, isZeroFee } from './fee';
import { topUpSchema } from './schema';
import { panel, useMoney } from './ui';

export function DepositView({
  wallet,
  userId,
  fees,
  baseUrl,
  airwallexEnv,
}: {
  wallet: WalletPrincipalRes;
  userId: string;
  fees: { deposit: FeeRes | null; withdrawal: FeeRes | null };
  baseUrl: string;
  /** Airwallex environment from the AIRWALLEX_ENV setting (fake maps to the sandbox). */
  airwallexEnv: 'demo' | 'prod';
}) {
  const { t, locale, money } = useMoney();
  const tb = useTranslations('busy');
  const [amount, setAmount] = useState('0.00');
  const [open, setOpen] = useState(false);
  const [buffer, setBuffer] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    import('airwallex-payment-elements')
      .then(async m => {
        const sdk = await m.default.loadAirwallex({ env: airwallexEnv });
        if (!sdk) throw new Error('Payment SDK unavailable');
        if (active) setReady(true);
      })
      .catch(() => {
        if (active) setError(t('wallets.deposit.initError'));
      });
    return () => {
      active = false;
    };
  }, [t, airwallexEnv]);
  const parsed = topUpSchema(t).safeParse({ amount });
  const n = Number(amount);
  const fee = fees.deposit ? calcFee(fees.deposit, n) : null;
  function confirm() {
    setAmount((Number(buffer || '0') / 100).toFixed(2));
    setOpen(false);
    setError('');
  }
  function key(k: string) {
    if (/^\d$/.test(k)) setBuffer(b => (b + k).replace(/^0+/, ''));
    else if (k === 'Backspace') setBuffer(b => b.slice(0, -1));
    else if (k === 'Clear') setBuffer('');
    else if (k === 'Enter') confirm();
  }
  async function submit() {
    if (!parsed.success || busy || !ready) return;
    setBusy(true);
    setError('');
    const r = await moneyApi().startDeposit(wallet.id, userId, parsed.data.amount, t('wallets.deposit.initError'));
    if (!r.ok) {
      setError(r.problem.message);
      setBusy(false);
      return;
    }
    if (!r.data.externalReference || !r.data.secret) {
      setError(t('wallets.deposit.initError'));
      setBusy(false);
      return;
    }
    try {
      const Airwallex = (await import('airwallex-payment-elements')).default;
      await Airwallex.redirectToCheckout({
        env: airwallexEnv,
        intent_id: r.data.externalReference ?? '',
        client_secret: r.data.secret ?? '',
        currency: 'SGD',
        successUrl: `${baseUrl}/wallets/deposit/success`,
        failUrl: `${baseUrl}/wallets/deposit/failed`,
        cancelUrl: `${baseUrl}/wallets/deposit/cancel`,
      });
    } catch {
      setError(t('wallets.deposit.initError'));
    }
    setBusy(false);
  }
  return (
    <PageContainer className="max-w-2xl pb-24 md:pb-10">
      <PageHeader
        title={t('money.addMoney')}
        description={t('wallets.deposit.balance', { amount: money(wallet.usable) })}
      />
      <section className={`${panel} text-center`}>
        <p className="text-muted-foreground text-sm">{t('wallets.deposit.prompt')}</p>
        <button
          className="focus-visible:ring-ring font-display tabular my-8 min-h-20 w-full rounded-xl text-[clamp(2.5rem,12vw,4.5rem)] font-extrabold tracking-tighter focus-visible:ring-2 focus-visible:outline-none"
          aria-haspopup="dialog"
          data-testid="deposit-amount"
          aria-label={t('wallets.deposit.amountLabel')}
          onClick={() => {
            setBuffer(String(Math.round(n * 100)));
            setOpen(true);
          }}
        >
          {money(n)}
        </button>
        {/* two a row on a phone: "SGD 100.00" does not fit a quarter of 320px */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[10, 25, 50, 100].map(v => (
            <Button
              key={v}
              variant={n === v ? 'secondary' : 'outline'}
              onClick={() => {
                setAmount(v.toFixed(2));
                setError('');
              }}
            >
              {money(v)}
            </Button>
          ))}
        </div>
        <div className="mt-7 space-y-3 border-t pt-5 text-left text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">{t('money.newBalance')}</span>
            <span className="tabular font-medium">{money(roundToEvenCents(wallet.usable + n))}</span>
          </div>
          {fees.deposit && !isZeroFee(fees.deposit) ? (
            <>
              <p>{t('wallets.deposit.feeNoticeDeposit', { desc: describeFee(fees.deposit, t, locale) })}</p>
              <div className="flex justify-between">
                <span>{t('money.fee')}</span>
                <span className="tabular">{fee === null ? '—' : money(fee)}</span>
              </div>
              <p className="text-muted-foreground text-xs">
                {t('wallets.deposit.feeTooltipDeposit', { desc: describeFee(fees.deposit, t, locale) })}
              </p>
            </>
          ) : (
            <p>{t('wallets.deposit.feeNoticeFree')}</p>
          )}
          {!isZeroFee(fees.withdrawal) && (
            <p className="text-muted-foreground text-xs">
              {fees.withdrawal
                ? t(
                    fees.deposit && !isZeroFee(fees.deposit)
                      ? 'wallets.deposit.feeNoticeWithdrawAlso'
                      : 'wallets.deposit.feeNoticeWithdraw',
                    { desc: describeFee(fees.withdrawal, t, locale) },
                  )
                : t('wallets.deposit.feeNoticeWithdrawGeneric')}
            </p>
          )}
        </div>
        {!parsed.success && n > 0 && (
          <p role="alert" className="text-destructive mt-4 text-sm">
            {parsed.error.issues[0].message}
          </p>
        )}
        {error && (
          <p role="alert" className="text-destructive mt-4 text-sm">
            {error}
          </p>
        )}
        <Button
          variant="catch"
          size="lg"
          className="mt-6 w-full"
          loading={busy}
          loadingLabel={tb('opening')}
          disabled={!parsed.success || !ready}
          onClick={submit}
        >
          {t('money.continueCheckout')}
          <ArrowUpRight aria-hidden="true" />
        </Button>
        <p className="text-muted-foreground mt-4 flex items-center justify-center gap-2 text-xs">
          <ShieldCheck className="size-4" aria-hidden="true" />
          {t('money.secureCheckout')}
        </p>
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="top-auto bottom-0 translate-y-0 rounded-b-none sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 sm:rounded-2xl"
          onKeyDown={e => {
            if (/^\d$/.test(e.key) || ['Backspace', 'Enter'].includes(e.key)) {
              e.preventDefault();
              key(e.key);
            }
          }}
        >
          <DialogTitle>{t('wallets.deposit.keypad.title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('wallets.deposit.enterAmount')}</DialogDescription>
          <output
            aria-live="polite"
            className="font-display tabular py-4 text-center text-[clamp(2.25rem,11vw,3.75rem)] font-extrabold tracking-tighter"
          >
            {money(Number(buffer || '0') / 100)}
          </output>
          {/* two a row: the keypad dialog is narrow at every screen size */}
          <div className="grid grid-cols-2 gap-2">
            {[10, 25, 50, 100].map(v => (
              <Button key={v} variant="outline" onClick={() => setBuffer(String(v * 100))}>
                {money(v)}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Backspace'].map(k => (
              <Button
                key={k}
                // the word key (Malay "Kosongkan") gets smaller words to fit a third of a 320px keypad
                className={k === 'Clear' ? 'h-12 px-1 text-sm' : 'h-12 text-xl'}
                variant="ghost"
                aria-label={
                  k === 'Backspace'
                    ? t('wallets.deposit.keypadBackspace')
                    : k === 'Clear'
                      ? t('wallets.deposit.keypad.clear')
                      : k
                }
                onClick={() => key(k)}
              >
                {k === 'Backspace' ? (
                  <Delete aria-hidden="true" className="size-6" />
                ) : k === 'Clear' ? (
                  t('wallets.deposit.keypad.clear')
                ) : (
                  k
                )}
              </Button>
            ))}
          </div>
          <Button onClick={confirm}>{t('actions.confirm')}</Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t('actions.cancel')}
          </Button>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

export function DepositResult({
  status,
  wallet,
}: {
  status: 'success' | 'cancel' | 'failed';
  wallet: WalletPrincipalRes;
}) {
  const { t, money } = useMoney();
  const tb = useTranslations('busy');
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  return (
    <PageContainer className="max-w-xl pb-24 md:pb-10">
      <section className={`${panel} my-8 text-center`} data-big-seal>
        <Mascot
          mood={status === 'success' ? 'cheer' : status === 'failed' ? 'worried' : 'sleepy'}
          priority
          className="mx-auto w-36 sm:w-44"
          sizes="176px"
        />
        <h1 className="mt-6 text-4xl leading-none font-extrabold">{t(`wallets.deposit.${status}.title`)}</h1>
        <p className="text-muted-foreground mt-3">
          {t(status === 'success' ? 'money.depositReturned' : `wallets.deposit.${status}.message`)}
        </p>
        {status === 'success' && (
          <p className="mt-5 text-sm">
            {t('wallets.deposit.success.currentBalance', { amount: money(wallet.usable) })}
          </p>
        )}
        {status === 'success' && (
          <Button
            className="mt-3"
            variant="ghost"
            loading={refreshing}
            loadingLabel={tb('refreshing')}
            onClick={() => startRefresh(() => router.refresh())}
          >
            {t('money.refreshBalance')}
          </Button>
        )}
        <Button asChild size="lg" variant={status === 'failed' ? 'catch' : 'default'} className="mt-8 w-full">
          <Link href={status === 'failed' ? '/wallets/deposit' : `/wallets/${wallet.id}`}>
            {t(status === 'failed' ? 'wallets.deposit.failed.tryAgain' : 'wallets.deposit.viewWallet')}
          </Link>
        </Button>
      </section>
    </PageContainer>
  );
}
