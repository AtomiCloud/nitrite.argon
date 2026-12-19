'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { FeeRes, WithdrawalAction, WithdrawalPrincipalRes } from './model';
import { moneyApi } from './api';
import { piiApi } from '@/features/pii/api';
import { isMaskedNumber } from '@/features/pii/logic';
import { InlineRevealStatus } from '@/features/pii/reveal-banner';
import { useReveals } from '@/features/pii/reveal-provider';
import { calcFee } from './fee';
import { completeManualI18nPrefix, isCardRefund, rmiActions, withdrawalNet } from './withdrawal';
import { useMoney } from './ui';

type Action = WithdrawalAction;

/** The busy words for each action (busy.* catalog), so the confirm button says what it is doing. */
const BUSY_WORDS = {
  approve: 'approving',
  cancel: 'cancelling',
  reject: 'rejecting',
  completeManual: 'completing',
  reconcile: 'reconciling',
  forceComplete: 'completing',
  requeue: 'requeueing',
} as const satisfies Record<Action, string>;
export function WithdrawalActions({
  withdrawal: w,
  admin,
  cancelUserId,
  compact = false,
}: {
  withdrawal: WithdrawalPrincipalRes;
  admin: boolean;
  cancelUserId: string;
  /** dense list row: the buttons join the row's action cell and shrink on desktop */
  compact?: boolean;
}) {
  const { t, money } = useMoney();
  const tb = useTranslations('busy');
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fee, setFee] = useState<FeeRes | null>(null);
  const [feeLoading, setFeeLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  // staff see another user's PayNow number masked; a manual payout needs the real one, from an audited call
  const reveals = useReveals();
  const payout = reveals.getPayout(w.id);
  const numberMasked = isMaskedNumber(w.record.payNowNumber) && !payout;
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [payoutError, setPayoutError] = useState('');
  const pending = w.status.status?.toLowerCase() === 'pending';
  const rmi = w.status.status === 'RequireManualIntervention';
  const card = isCardRefund(w.record);
  const remediation = rmiActions(w);
  const prefix =
    action === 'completeManual'
      ? completeManualI18nPrefix(w)
      : action === 'forceComplete'
        ? 'withdrawals.rmi.forceComplete'
        : action === 'requeue'
          ? 'withdrawals.rmi.requeue'
          : `withdrawals.${action}`;
  const feeAmount = w.payout?.fee ?? (fee ? calcFee(fee, w.record.amount) : null);
  const net = withdrawalNet(w.record.amount, feeAmount);
  const values = {
    amount: money(w.record.amount),
    payNowNumber: payout?.payNowNumber ?? w.record.payNowNumber ?? '',
    confirmationNumber: w.payout?.confirmationNumber ?? '',
    net: net === null ? '—' : money(net),
  };
  async function open(a: Action) {
    setAction(a);
    setNote('');
    setFile(null);
    setError('');
    if (a === 'completeManual' && w.payout?.fee == null) {
      setFeeLoading(true);
      const result = await moneyApi().fee(t('withdrawals.completeManual.feeLoadFailed'));
      setFee(result.ok ? result.data : null);
      setFeeLoading(false);
    }
  }
  async function showPayoutNumber() {
    if (payoutBusy) return;
    setPayoutBusy(true);
    setPayoutError('');
    const ticket = reveals.begin();
    const r = await piiApi().payoutNumber(w.id, t('withdrawals.payout.failed'));
    setPayoutBusy(false);
    if (!r.ok) {
      setPayoutError(
        r.problem.code === 'pii_scope_not_applicable' ? t('withdrawals.payout.notDue') : t('withdrawals.payout.failed'),
      );
      return;
    }
    if (reveals.putPayout(r.data, ticket) === 'expired') setPayoutError(t('withdrawals.payout.failed'));
  }
  async function retryFee() {
    if (retrying) return;
    setRetrying(true);
    await open('completeManual');
    setRetrying(false);
  }
  async function submit() {
    if (!action || busy) return;
    if ((action === 'cancel' || action === 'reject') && (note.length < 2 || note.length > 4096)) {
      setError(t(`withdrawals.${action}.${note.length < 2 ? 'noteRequired' : 'noteTooLong'}`));
      return;
    }
    if (action === 'completeManual' && (!file || net === null)) return;
    setBusy(true);
    setError('');
    const current = action;
    const result = await moneyApi().actOnWithdrawal(
      current,
      w.id,
      { cancelUserId, note, file },
      t(`${current === 'completeManual' ? 'withdrawals.completeManual' : prefix}.failed`),
    );
    setBusy(false);
    if (!result.ok) {
      const p = result.problem;
      if (current === 'approve' && p.payload?.type === 'refundablePool')
        setError(
          t('withdrawals.approve.poolShrank', {
            required: money(p.payload.required),
            available: money(p.payload.available),
          }),
        );
      else setError(p.message);
      return;
    }
    toast.success(
      t(
        current === 'approve' && card
          ? 'withdrawals.approve.successCard'
          : `${current === 'completeManual' ? 'withdrawals.completeManual' : prefix}.success`,
        values,
      ),
    );
    setAction(null);
    router.refresh();
  }
  const buttons: { action: Action; key: string; disabled?: boolean }[] = [];
  if (pending) {
    if (admin) {
      if (card) buttons.push({ action: 'approve', key: 'withdrawals.approve.trigger' });
      buttons.push(
        { action: 'completeManual', key: 'withdrawals.completeManual.trigger' },
        { action: 'reject', key: 'actions.reject' },
      );
    }
    buttons.push({ action: 'cancel', key: 'withdrawals.cancel.title' });
  }
  if (admin && w.status.status === 'Processing')
    buttons.push({ action: 'reconcile', key: 'withdrawals.reconcile.trigger' });
  if (admin && rmi) {
    if (remediation.completeManual)
      buttons.push({ action: 'completeManual', key: 'withdrawals.completeManual.handPaid.trigger' });
    if (remediation.forceComplete)
      buttons.push({
        action: 'forceComplete',
        key: 'withdrawals.rmi.forceComplete.trigger',
        disabled: !w.payout?.confirmationNumber,
      });
    buttons.push(
      { action: 'reject', key: 'withdrawals.rmi.reject' },
      { action: 'requeue', key: 'withdrawals.rmi.requeue.trigger' },
    );
  }
  if (!buttons.length) return null;
  let instructions = '';
  if (action === 'approve')
    instructions = t(`withdrawals.approve.${card ? 'instructionsCard' : 'instructions'}`, values);
  if (action === 'cancel' || action === 'reject')
    instructions = t(`withdrawals.${action}.${card ? 'confirmCard' : 'confirm'}`, values);
  if (action === 'completeManual' || action === 'forceComplete') instructions = t(`${prefix}.instructions`, values);
  if (action === 'completeManual' && prefix.endsWith('handPaid')) instructions = t('money.handPaidInstructions');
  if (action === 'requeue') instructions = t('withdrawals.rmi.requeue.warning', values);
  return (
    <>
      <div className={compact ? 'contents' : 'flex flex-wrap gap-2'}>
        {buttons.map(b => (
          <Button
            key={b.action}
            className={compact ? 'lg:h-9 lg:rounded-lg lg:px-3 lg:text-[13px]' : undefined}
            variant={b.action === 'requeue' ? 'destructive' : 'outline'}
            disabled={b.disabled}
            aria-haspopup="dialog"
            onClick={() => void open(b.action)}
          >
            {t(b.key)}
          </Button>
        ))}
      </div>
      <Dialog
        open={action !== null}
        onOpenChange={v => {
          if (!v && !busy) setAction(null);
        }}
      >
        <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0">
          <div className="shrink-0 border-b px-6 py-5 pr-14">
            <DialogTitle>
              {!action ? '' : action === 'reconcile' ? t('withdrawals.reconcile.trigger') : t(`${prefix}.title`)}
            </DialogTitle>
          </div>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={e => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="grid min-h-0 gap-4 overflow-y-auto px-6 py-4">
              <DialogDescription>{instructions || t('withdrawals.reconcile.trigger')}</DialogDescription>
              {action === 'requeue' && net !== null && (
                <p className="tabular font-semibold">
                  {t('money.net')}: {money(net)}
                </p>
              )}
              {(action === 'cancel' || action === 'reject') && (
                <>
                  <Label htmlFor="withdraw-note">{t('fields.notes')}</Label>
                  <textarea
                    id="withdraw-note"
                    className="bg-background min-h-24 w-full rounded-lg border p-3 text-sm"
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    required
                    minLength={2}
                    maxLength={4096}
                  />
                </>
              )}
              {action === 'completeManual' && (
                <>
                  <p className="tabular text-sm">{t('withdrawals.completeManual.amountLine', values)}</p>
                  {feeAmount !== null && feeAmount !== 0 && (
                    <p className="text-muted-foreground tabular text-sm">
                      {t('withdrawals.completeManual.feeLine', { fee: money(feeAmount) })}
                    </p>
                  )}
                  <p className="tabular font-semibold">
                    {net === null
                      ? t(
                          feeLoading
                            ? 'withdrawals.completeManual.feeLoading'
                            : 'withdrawals.completeManual.feeUnavailable',
                        )
                      : t(
                          prefix.endsWith('handPaid')
                            ? `${prefix}.netLine`
                            : card
                              ? 'withdrawals.completeManual.transferExactlyCard'
                              : 'withdrawals.completeManual.transferExactly',
                          values,
                        )}
                  </p>
                  {payout && !card && <InlineRevealStatus userId={payout.userId} />}
                  {numberMasked && !card && (
                    <div className="flex flex-col items-start gap-1">
                      <p className="text-muted-foreground text-xs">{t('withdrawals.payout.hint')}</p>
                      <Button
                        type="button"
                        variant="outline"
                        loading={payoutBusy}
                        loadingLabel={t('withdrawals.payout.working')}
                        onClick={() => void showPayoutNumber()}
                        data-testid="show-payout-number"
                      >
                        {t('withdrawals.payout.show')}
                      </Button>
                      {payoutError && (
                        <p role="alert" className="text-destructive text-[13px] font-medium">
                          {payoutError}
                        </p>
                      )}
                    </div>
                  )}
                  {net === null && (!feeLoading || retrying) && (
                    <Button
                      type="button"
                      variant="outline"
                      loading={retrying}
                      loadingLabel={tb('retrying')}
                      onClick={() => void retryFee()}
                    >
                      {t('actions.retry')}
                    </Button>
                  )}
                  <Label htmlFor="receipt">
                    {t('withdrawals.card.receiptAlt')}
                    <span aria-hidden="true"> ({t('money.required')})</span>
                  </Label>
                  <Input
                    className="h-11"
                    id="receipt"
                    type="file"
                    required
                    onChange={e => setFile(e.target.files?.[0] ?? null)}
                  />
                </>
              )}
              {error && (
                <p role="alert" className="text-destructive text-sm">
                  {error}
                </p>
              )}
            </div>
            <div className="shrink-0 border-t p-4">
              {(action === 'completeManual' || action === 'requeue') && net !== null && (
                <p className="mb-3 flex items-center justify-between gap-3 text-sm font-semibold">
                  <span>{t('money.net')}</span>
                  <span className="tabular">{money(net)}</span>
                </p>
              )}
              <Button
                className="h-12 w-full"
                variant={action === 'requeue' ? 'destructive' : 'default'}
                loading={busy}
                loadingLabel={tb(BUSY_WORDS[action ?? 'approve'])}
                disabled={action === 'completeManual' && (net === null || !file)}
              >
                {action === 'requeue' ? t('withdrawals.rmi.requeue.confirm') : t('actions.confirm')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
