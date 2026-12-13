'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { FeeRes, WithdrawalPrincipalRes } from '@/lib/api/core/data-contracts';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import { calcFee } from './fee';
import { completeManualI18nPrefix, isCardRefund, rmiActions, withdrawalNet } from './withdrawal';
import { useMoney } from './ui';

type Action = 'approve' | 'cancel' | 'reject' | 'completeManual' | 'reconcile' | 'forceComplete' | 'requeue';
export function WithdrawalActions({
  withdrawal: w,
  admin,
  cancelUserId,
}: {
  withdrawal: WithdrawalPrincipalRes;
  admin: boolean;
  cancelUserId: string;
}) {
  const { t, money } = useMoney();
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fee, setFee] = useState<FeeRes | null>(null);
  const [feeLoading, setFeeLoading] = useState(false);
  const [error, setError] = useState('');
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
    payNowNumber: w.record.payNowNumber ?? '',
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
      const result = await callApi(
        () => browserApi().vFeeDetail('Withdrawal', '1.0'),
        t('withdrawals.completeManual.feeLoadFailed'),
      );
      setFee(result.ok ? result.data : null);
      setFeeLoading(false);
    }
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
    const api = browserApi();
    const current = action;
    const result = await callApi(
      () => {
        switch (current) {
          case 'approve':
            return api.vWithdrawalApproveCreate(w.id, '1.0');
          case 'cancel':
            return api.vWithdrawalCancelCreate(w.id, cancelUserId, '1.0', { note });
          case 'reject':
            return api.vWithdrawalRejectCreate(w.id, '1.0', { note });
          case 'completeManual':
            return api.vWithdrawalCompleteCreate(w.id, '1.0', { file: file! });
          case 'reconcile':
            return api.vWithdrawalReconcileCreate(w.id, '1.0');
          case 'forceComplete':
            return api.vWithdrawalCompletePayoutCreate(w.id, '1.0');
          case 'requeue':
            return api.vWithdrawalRequeueCreate(w.id, '1.0');
        }
      },
      t(`${current === 'completeManual' ? 'withdrawals.completeManual' : prefix}.failed`),
    );
    setBusy(false);
    if (!result.ok) {
      const p = result.problem;
      const data = p.data as { required?: number; available?: number } | undefined;
      if (
        current === 'approve' &&
        p.type.includes('insufficient_refundable_pool') &&
        data?.required != null &&
        data.available != null
      )
        setError(
          t('withdrawals.approve.poolShrank', { required: money(data.required), available: money(data.available) }),
        );
      else setError(p.detail ?? p.title);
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
      <div className="flex flex-wrap gap-2">
        {buttons.map(b => (
          <Button
            key={b.action}
            variant={b.action === 'requeue' ? 'destructive' : 'outline'}
            disabled={b.disabled}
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
                  {net === null && !feeLoading && (
                    <Button type="button" variant="outline" onClick={() => void open('completeManual')}>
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
                disabled={busy || (action === 'completeManual' && (net === null || !file))}
              >
                {busy
                  ? t('actions.processing')
                  : action === 'requeue'
                    ? t('withdrawals.rmi.requeue.confirm')
                    : t('actions.confirm')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
