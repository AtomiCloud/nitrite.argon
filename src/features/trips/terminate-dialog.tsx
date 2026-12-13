'use client';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { BookingPrincipalRes, FeeRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { describeFee } from './fee';
import { NameChip, NameConfirm } from './name-confirm';
import { STICKY_FOOTER } from './trip-bits';
import { ownerScope, type Actor } from './types';

/**
 * Terminate a Completed booking (argon TerminateBooking). The configurable
 * termination fee must be disclosed before the destructive action, so it is
 * loaded every time the dialog opens and confirming is blocked until it is
 * known (retry on failure).
 */
export function TerminateDialog({
  booking,
  actor,
  triggerClassName,
}: {
  booking: BookingPrincipalRes;
  actor: Actor;
  triggerClassName?: string;
}) {
  const t = useTranslations('bookingActions.terminate');
  const tFee = useTranslations('fees.display');
  const f = useFormat();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [fee, setFee] = useState<FeeRes | null>(null);
  const [feeLoading, setFeeLoading] = useState(false);
  const [feeFailed, setFeeFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const name = booking.passenger.fullName ?? '';
  const valid = typed === name;

  const loadFee = useCallback(async () => {
    setFeeLoading(true);
    setFeeFailed(false);
    const r = await callApi(() => browserApi().vFeeDetail('Termination', '1.0'), t('feeLoadFailed'));
    if (r.ok) {
      setFee(r.data);
    } else {
      console.error(r.problem);
      setFee(null);
      setFeeFailed(true);
    }
    setFeeLoading(false);
  }, [t]);

  useEffect(() => {
    // load on every open; reset on close
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadFee();
    } else {
      setFee(null);
      setFeeFailed(false);
      setTyped('');
    }
  }, [open, loadFee]);

  const canConfirm = valid && fee != null && !feeFailed && !feeLoading && !submitting;

  async function terminate() {
    if (!canConfirm) return;
    setSubmitting(true);
    const r = await callApi(
      () => browserApi().vBookingTerminateCreate(booking.id, '1.0', ownerScope(actor)),
      t('error'),
    );
    setSubmitting(false);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.info(t('success'));
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={o => !submitting && setOpen(o)}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className={`text-destructive hover:text-destructive h-11 ${triggerClassName ?? ''}`}
          data-testid="terminate-booking"
        >
          <Trash2 aria-hidden="true" />
          {t('trigger')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('intro')}</DialogDescription>
        </DialogHeader>
        <Alert>
          <AlertTriangle />
          <AlertTitle>{t('takeNoteTitle')}</AlertTitle>
          <AlertDescription>
            {feeLoading ? (
              <span className="inline-flex items-center gap-2" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {t('feeLoading')}
              </span>
            ) : feeFailed || fee == null ? (
              <span className="text-destructive flex flex-col items-start gap-2" role="alert">
                <span>{t('feeLoadFailed')}</span>
                <Button variant="outline" size="sm" onClick={loadFee}>
                  {t('feeRetry')}
                </Button>
              </span>
            ) : (
              t('feeNotice', { fee: describeFee(fee, tFee, f) })
            )}
          </AlertDescription>
        </Alert>
        <p>
          {t('typeNameBefore')} <NameChip>{name}</NameChip> {t('typeNameAfter')}
        </p>
        <NameConfirm name={name} value={typed} onChange={setTyped} hint={t('typeNameError')} onEnter={terminate} />
        <DialogFooter className={STICKY_FOOTER}>
          <Button
            size="lg"
            variant="destructive"
            className="w-full"
            onClick={terminate}
            disabled={!canConfirm}
            data-testid="confirm-terminate"
          >
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {t('confirmButton')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
