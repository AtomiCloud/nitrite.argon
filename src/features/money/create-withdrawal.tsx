'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ArrowRight, CreditCard, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { moneyApi } from './api';
import type { FeeRes, WithdrawalSettingsRes, WalletPrincipalRes, RefundablePoolRes } from './model';
import { calcFee, describeFee, isZeroFee } from './fee';
import {
  DEFAULT_WITHDRAWAL_SETTINGS,
  makeCreateWithdrawalSchema,
  methodAvailability,
  toCreateWithdrawalReq,
  withdrawalNet,
  type WithdrawalMethod,
} from './withdrawal';
import { useMoney } from './ui';

export function CreateWithdrawal({ userId, wallet }: { userId: string; wallet: WalletPrincipalRes }) {
  const { t, locale, money } = useMoney();
  const tb = useTranslations('busy');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<WithdrawalSettingsRes>(DEFAULT_WITHDRAWAL_SETTINGS);
  const [pool, setPool] = useState<RefundablePoolRes | null>(null);
  const [fee, setFee] = useState<FeeRes | null>(null);
  const [amount, setAmount] = useState('');
  const [payNowNumber, setPayNowNumber] = useState('');
  const [method, setMethod] = useState<WithdrawalMethod>('CardRefund');
  const [error, setError] = useState('');
  const [review, setReview] = useState(false);
  const [methodNotice, setMethodNotice] = useState('');
  const availability = methodAvailability(settings, pool?.pool ?? null, Number(amount));
  const selected: WithdrawalMethod =
    method === 'PayNow' && availability.payNow !== 'selectable' && availability.card === 'selectable'
      ? 'CardRefund'
      : method === 'CardRefund' && availability.card === 'disabled' && availability.payNow === 'selectable'
        ? 'PayNow'
        : method;
  const valid = makeCreateWithdrawalSchema(t, {
    usable: wallet.usable,
    method: selected,
    pool: pool?.pool ?? null,
  }).safeParse({ amount, payNowNumber });
  const allowed =
    !loading &&
    loaded &&
    !availability.unavailable &&
    (selected === 'CardRefund'
      ? availability.card === 'selectable' && pool !== null && pool.pool > 0
      : availability.payNow === 'selectable');
  const feeAmount =
    fee && Number.isFinite(Number(amount)) && Number(amount) > 0 && Number(amount) <= wallet.usable
      ? calcFee(fee, Number(amount))
      : null;
  const net = withdrawalNet(Number(amount), feeAmount);
  async function load() {
    if (loaded) return;
    setLoading(true);
    const api = moneyApi();
    const [f, p, s] = await Promise.all([
      api.fee(t('withdrawals.create.feeLoadFailed')),
      api.refundablePool(userId, t('withdrawals.create.poolLoadFailed')),
      api.withdrawalSettings(t('withdrawals.create.settingsLoadFailed')),
    ]);
    setFee(f.ok ? f.data : null);
    setPool(p.ok ? p.data : null);
    setSettings(s.ok ? s.data : DEFAULT_WITHDRAWAL_SETTINGS);
    setLoaded(true);
    setLoading(false);
  }
  function changeAmount(value: string) {
    setMethodNotice('');
    const a = methodAvailability(settings, pool?.pool ?? null, Number(value));
    if (method === 'PayNow' && a.payNow !== 'selectable' && a.card === 'selectable') {
      setMethod('CardRefund');
      setMethodNotice(t('withdrawals.create.backToCard'));
    }
    setAmount(value);
    setError('');
    setReview(false);
  }
  async function submit() {
    if (!valid.success || !allowed || busy) return;
    setBusy(true);
    const r = await moneyApi().createWithdrawal(
      userId,
      toCreateWithdrawalReq(selected, valid.data),
      t('withdrawals.create.failed'),
    );
    setBusy(false);
    if (!r.ok) {
      setError(r.problem.message);
      return;
    }
    toast.success(t('withdrawals.create.success', { amount: money(valid.data.amount) }));
    setOpen(false);
    setLoaded(false);
    setAmount('');
    setReview(false);
    router.refresh();
  }
  return (
    <Dialog
      open={open}
      onOpenChange={v => {
        if (busy) return;
        setOpen(v);
        setError('');
        setReview(false);
        if (v) void load();
      }}
    >
      <DialogTrigger asChild>
        <Button>{t('withdrawals.create.trigger')}</Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b px-6 py-5 pr-14">
          <DialogTitle>{t('withdrawals.create.title')}</DialogTitle>
        </div>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={e => {
            e.preventDefault();
            if (!valid.success) {
              setError(valid.error.issues[0].message);
              return;
            }
            if (review) void submit();
            else setReview(true);
          }}
        >
          <div className="grid min-h-0 gap-4 overflow-y-auto px-6 py-4">
            <DialogDescription>{t('withdrawals.create.intro')}</DialogDescription>
            <div className="bg-muted flex items-center justify-between gap-3 rounded-xl p-4 text-sm">
              <div>
                <p className="font-medium">{t('wallets.detail.title')}</p>
                <p className="text-muted-foreground tabular">{money(wallet.usable)}</p>
              </div>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              <span>{t(`withdrawals.method.${selected}`)}</span>
            </div>
            {!review ? (
              <>
                <div className="flex justify-between">
                  <Label htmlFor="withdraw-amount">{t('fields.amount')}</Label>
                  <button
                    type="button"
                    className="text-primary min-h-11 text-sm font-medium underline"
                    onClick={() => changeAmount(String(wallet.usable))}
                  >
                    {t('money.max')}
                  </button>
                </div>
                <Input
                  id="withdraw-amount"
                  value={amount}
                  onChange={e => changeAmount(e.target.value)}
                  inputMode="decimal"
                  enterKeyHint="next"
                  className="font-display tabular h-16 text-3xl font-extrabold"
                  autoComplete="off"
                  aria-invalid={amount !== '' && !valid.success}
                  aria-describedby={amount !== '' && !valid.success ? 'withdraw-validation' : undefined}
                />
                <fieldset className="grid gap-3">
                  <legend className="mb-2 text-sm font-medium">{t('withdrawals.create.methodLabel')}</legend>
                  <label className="has-checked:border-primary has-checked:bg-primary/5 flex items-start gap-3 rounded-xl border p-4">
                    <input
                      type="radio"
                      name="method"
                      className="mt-1 size-4"
                      checked={selected === 'CardRefund'}
                      disabled={availability.card === 'disabled' || loading}
                      onChange={() => setMethod('CardRefund')}
                    />
                    <CreditCard className="mt-1 size-5 shrink-0" aria-hidden="true" />
                    <span className="text-sm">
                      <span className="block font-medium">{t('withdrawals.create.methodCardRefund')}</span>
                      <span className="text-muted-foreground">
                        {t(
                          availability.card === 'disabled'
                            ? 'withdrawals.create.methodCardRefundDisabled'
                            : 'withdrawals.create.methodCardRefundDesc',
                        )}
                      </span>
                    </span>
                  </label>
                  {availability.payNow !== 'hidden' && (
                    <label className="has-checked:border-primary has-checked:bg-primary/5 flex items-start gap-3 rounded-xl border p-4">
                      <input
                        type="radio"
                        name="method"
                        className="mt-1 size-4"
                        checked={selected === 'PayNow'}
                        disabled={availability.payNow !== 'selectable' || loading}
                        onChange={() => setMethod('PayNow')}
                      />
                      <Smartphone className="mt-1 size-5 shrink-0" aria-hidden="true" />
                      <span className="text-sm">
                        <span className="block font-medium">{t('withdrawals.create.methodPayNow')}</span>
                        <span className="text-muted-foreground">
                          {t(
                            availability.payNow === 'locked'
                              ? 'withdrawals.create.methodPayNowFallback'
                              : 'withdrawals.create.methodPayNowDesc',
                          )}
                        </span>
                      </span>
                    </label>
                  )}
                </fieldset>
                {methodNotice && (
                  <p role="status" className="bg-info-soft text-info-soft-foreground rounded-xl p-3 text-xs">
                    {methodNotice}
                  </p>
                )}
                {loading ? (
                  <p role="status" className="text-muted-foreground text-sm">
                    {t('withdrawals.create.poolLoading')}
                  </p>
                ) : pool ? (
                  <p className="text-muted-foreground text-xs">
                    {t('withdrawals.create.poolLine', { pool: money(pool.pool), windowDays: pool.windowDays })}
                  </p>
                ) : (
                  <p role="alert" className="text-destructive text-sm">
                    {t('withdrawals.create.poolUnavailable')}
                  </p>
                )}
                {selected === 'CardRefund' && pool?.pool === 0 && (
                  <p className="text-sm" role="alert">
                    {t('withdrawals.create.poolEmpty', { windowDays: pool.windowDays })}
                  </p>
                )}
                {availability.unavailable && <p role="alert">{t('withdrawals.create.unavailable')}</p>}
                {selected === 'PayNow' && (
                  <>
                    <Label htmlFor="paynow">{t('withdrawals.create.payNowPlaceholder')}</Label>
                    <Input
                      id="paynow"
                      className="h-11"
                      value={payNowNumber}
                      onChange={e => setPayNowNumber(e.target.value)}
                      inputMode="numeric"
                      enterKeyHint="done"
                      autoComplete="off"
                      maxLength={8}
                    />
                    <p className="bg-warning-soft text-warning-soft-foreground rounded-xl p-3 text-xs">
                      {t('withdrawals.create.payNowWarningPrefix')} {t('withdrawals.create.payNowWarningEmphasis')}{' '}
                      {t('withdrawals.create.payNowWarningSuffix')}
                    </p>
                  </>
                )}
              </>
            ) : (
              <div className="rounded-xl border p-4">
                <p className="font-display tabular text-3xl font-extrabold">{money(Number(amount))}</p>
                <p className="mt-2">
                  {t(`withdrawals.method.${selected}`)} {selected === 'PayNow' && payNowNumber}
                </p>
                <Button type="button" variant="ghost" className="mt-2" onClick={() => setReview(false)}>
                  {t('actions.edit')}
                </Button>
              </div>
            )}
            {fee && !isZeroFee(fee) && feeAmount !== null && (
              <div className="bg-muted grid gap-2 rounded-xl p-4 text-sm">
                <p>{t('withdrawals.create.feeLine', { desc: describeFee(fee, t, locale), fee: money(feeAmount) })}</p>
                <p className="tabular font-semibold">{t('withdrawals.create.youReceive', { net: money(net ?? 0) })}</p>
                <p className="text-muted-foreground text-xs">
                  {t('withdrawals.create.feeTooltip', { desc: describeFee(fee, t, locale) })}
                </p>
              </div>
            )}
            <p className="text-muted-foreground text-xs">
              {t('withdrawals.create.durationPrefix')} {t('withdrawals.create.durationEmphasis')}{' '}
              {t('withdrawals.create.durationSuffix')}
            </p>
            {!valid.success && amount !== '' && (
              <FieldError id="withdraw-validation">{valid.error.issues[0].message}</FieldError>
            )}
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
          </div>
          <div className="shrink-0 border-t p-4">
            <Button
              className="h-12 w-full"
              loading={busy || loading}
              loadingLabel={review ? tb('requesting') : tb('loading')}
              disabled={!allowed || !valid.success}
            >
              {review ? t('withdrawals.create.submit') : t('money.review')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
