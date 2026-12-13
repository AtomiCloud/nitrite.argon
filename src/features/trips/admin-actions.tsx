'use client';
import { Check, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import type { BookingPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage, type ApiResult } from '@/lib/api/problem';
import { STICKY_FOOTER } from './trip-bits';

/** Run an admin action, toast the outcome and refresh the server data. */
function useAdminAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run<T>(action: () => Promise<ApiResult<T>>, okMessage: string): Promise<boolean> {
    setBusy(true);
    const r = await action();
    setBusy(false);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return false;
    }
    toast.info(okMessage);
    router.refresh();
    return true;
  }
  return { busy, run };
}

/**
 * Admin-only: send a stuck Buying booking back to Pending so it retries (e.g.
 * after a transient KTMB failure). zinc guards it (Buying-only + uncaptured).
 */
export function RevertButton({ booking, className }: { booking: BookingPrincipalRes; className?: string }) {
  const t = useTranslations('bookingActions.row');
  const { busy, run } = useAdminAction();
  return (
    <Button
      variant="outline"
      className={`h-11 ${className ?? ''}`}
      disabled={busy}
      onClick={() =>
        run(
          () => callApi(() => browserApi().vBookingRevertCreate(booking.id, '1.0', { force: true }), t('revertError')),
          t('revertSuccess'),
        )
      }
    >
      {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
      {t('revert')}
    </Button>
  );
}

/**
 * Admin-only actions for RequireManualIntervention bookings (argon
 * ManualInterventionActions; its strings were hard-coded English, now i18n):
 * refund-cancel, revert to pending, or complete by hand with the KTMB ticket
 * PDF + booking/ticket numbers, with or without collecting the held reserve.
 */
export function ManualInterventionActions({
  booking,
  className,
}: {
  booking: BookingPrincipalRes;
  className?: string;
}) {
  const t = useTranslations('trips.manual');
  const { busy, run } = useAdminAction();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [bookingNo, setBookingNo] = useState('');
  const [ticketNo, setTicketNo] = useState('');
  const ids = useId();
  const formValid = file != null && bookingNo.trim().length > 0 && ticketNo.trim().length > 0;
  const api = browserApi();

  async function complete(collect: boolean) {
    if (!formValid) return;
    const done = await run(
      () =>
        callApi(
          () =>
            collect
              ? api.vBookingCompleteCreate(booking.id, '1.0', { file }, { bookingNo, ticketNo })
              : api.vBookingCompleteNoCollectCreate(booking.id, '1.0', { file }, { bookingNo, ticketNo }),
          t('completeError'),
        ),
      collect ? t('completedCollected') : t('completedHeld'),
    );
    if (done) setOpen(false);
  }

  return (
    <>
      <Button
        variant="outline"
        className={`text-destructive hover:text-destructive h-11 ${className ?? ''}`}
        disabled={busy}
        onClick={() =>
          run(() => callApi(() => api.vBookingCancelCreate(booking.id, '1.0', {}), t('cancelError')), t('cancelled'))
        }
      >
        <Trash2 aria-hidden="true" />
        {t('cancelRefund')}
      </Button>
      <Button
        variant="outline"
        className={`h-11 ${className ?? ''}`}
        disabled={busy}
        onClick={() =>
          run(
            () => callApi(() => api.vBookingRevertCreate(booking.id, '1.0', { force: true }), t('revertError')),
            t('reverted'),
          )
        }
      >
        <RotateCcw aria-hidden="true" />
        {t('revert')}
      </Button>
      <Dialog open={open} onOpenChange={o => !busy && setOpen(o)}>
        <DialogTrigger asChild>
          <Button className={`h-11 ${className ?? ''}`}>
            <Check aria-hidden="true" />
            {t('complete')}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('completeTitle')}</DialogTitle>
            <DialogDescription>{t('completeBody')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${ids}-file`}>{t('ticketPdf')}</Label>
              <Input
                id={`${ids}-file`}
                type="file"
                accept="application/pdf"
                className="h-auto py-2"
                onChange={e => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${ids}-bn`}>{t('bookingNo')}</Label>
              <Input id={`${ids}-bn`} className="h-11" value={bookingNo} onChange={e => setBookingNo(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${ids}-tn`}>{t('ticketNo')}</Label>
              <Input id={`${ids}-tn`} className="h-11" value={ticketNo} onChange={e => setTicketNo(e.target.value)} />
            </div>
            {!formValid ? <p className="text-muted-foreground text-sm">{t('allRequired')}</p> : null}
          </div>
          <DialogFooter className={`${STICKY_FOOTER} gap-2 sm:flex-row sm:justify-end`}>
            <Button
              size="lg"
              variant="secondary"
              className="border"
              disabled={busy || !formValid}
              onClick={() => complete(false)}
            >
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {t('completeNoCharge')}
            </Button>
            <Button size="lg" disabled={busy || !formValid} onClick={() => complete(true)}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {t('completeCharge')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
