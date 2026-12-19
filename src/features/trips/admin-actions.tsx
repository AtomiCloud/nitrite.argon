'use client';
import { Check, RotateCcw, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useFormat } from '@/hooks/use-format';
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
import { problemMessage, type ApiResult } from '@/lib/api/problem';
import { bookingApi } from './api';
import type { Booking } from './model';
import { STICKY_FOOTER } from './trip-bits';

/** Run an admin action, toast the outcome and refresh the server data. */
function useAdminAction() {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(null);
  const busy = active !== null;
  /** `key` names the button that started the action, so only that one shows the spinner. */
  async function run<T>(key: string, action: () => Promise<ApiResult<T>>, okMessage: string): Promise<boolean> {
    if (busy) return false;
    setActive(key);
    const r = await action();
    setActive(null);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return false;
    }
    toast.info(okMessage);
    router.refresh();
    return true;
  }
  return { busy, active, run };
}

/**
 * Admin-only: send a stuck Buying booking back to Pending so it retries (e.g.
 * after a transient KTMB failure). zinc guards it (Buying-only + uncaptured).
 */
export function RevertButton({ booking, className }: { booking: Booking; className?: string }) {
  const t = useTranslations('bookingActions.row');
  const tb = useTranslations('busy');
  const { busy, active, run } = useAdminAction();
  return (
    <Button
      variant="outline"
      className={`h-11 ${className ?? ''}`}
      loading={active === 'revert'}
      loadingLabel={tb('reverting')}
      disabled={busy}
      onClick={() => run('revert', () => bookingApi().revert(booking.id, t('revertError')), t('revertSuccess'))}
    >
      <RotateCcw aria-hidden="true" />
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
export function ManualInterventionActions({ booking, className }: { booking: Booking; className?: string }) {
  const t = useTranslations('trips.manual');
  const tb = useTranslations('busy');
  const { busy, active, run } = useAdminAction();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [bookingNo, setBookingNo] = useState('');
  const [ticketNo, setTicketNo] = useState('');
  const ids = useId();
  const f = useFormat();
  // pay already started: a KTMB ticket may exist, so it is never re-opened for another train (zinc: 409 pay_started)
  const fenced = booking.payStartedAt != null;
  const [ending, setEnding] = useState(false);
  const clock = (x: string) => f.clock(x, { hourCycle: 'h12' });
  const latest = [...(booking.slotOptions ?? []), booking.time ?? ''].filter(Boolean).sort().at(-1) ?? '';
  const formValid = file != null && bookingNo.trim().length > 0 && ticketNo.trim().length > 0;
  const api = bookingApi();

  async function complete(collect: boolean) {
    if (!formValid || busy) return;
    const done = await run(
      collect ? 'complete-charge' : 'complete-held',
      () => api.complete(booking.id, { file, bookingNo, ticketNo }, collect, t('completeError')),
      collect ? t('completedCollected') : t('completedHeld'),
    );
    if (done) setOpen(false);
  }

  return (
    <>
      {fenced ? (
        <Dialog open={ending} onOpenChange={o => !busy && setEnding(o)}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className={`text-destructive hover:text-destructive h-11 ${className ?? ''}`}
              data-testid="refund-anyway"
            >
              <Trash2 aria-hidden="true" />
              {t('refundAnyway')}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md" data-testid="refund-anyway-dialog">
            <DialogHeader>
              <DialogTitle>{t('refundAnywayTitle')}</DialogTitle>
              <DialogDescription>{t('refundAnywayBody')}</DialogDescription>
            </DialogHeader>
            <p
              className="bg-warning-soft text-warning-soft-foreground rounded-xl p-3 text-sm font-medium"
              data-testid="refund-anyway-ack"
            >
              {t('refundAnywayAck', {
                time: booking.time ? clock(booking.time) : '',
                until: latest ? clock(latest) : '',
              })}
            </p>
            <DialogFooter className={`${STICKY_FOOTER} gap-2 sm:flex-row sm:justify-end`}>
              <Button
                size="lg"
                variant="destructive"
                loading={active === 'cancel'}
                loadingLabel={tb('cancelling')}
                disabled={busy}
                data-testid="refund-anyway-confirm"
                onClick={async () => {
                  const done = await run(
                    'cancel',
                    () => api.cancel(booking.id, {}, t('cancelError'), true),
                    t('cancelled'),
                  );
                  if (done) setEnding(false);
                }}
              >
                {t('refundAnyway')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        <>
          <Button
            variant="outline"
            className={`text-destructive hover:text-destructive h-11 ${className ?? ''}`}
            loading={active === 'cancel'}
            loadingLabel={tb('cancelling')}
            disabled={busy}
            onClick={() => run('cancel', () => api.cancel(booking.id, {}, t('cancelError')), t('cancelled'))}
          >
            <Trash2 aria-hidden="true" />
            {t('cancelRefund')}
          </Button>
          <Button
            variant="outline"
            className={`h-11 ${className ?? ''}`}
            loading={active === 'revert'}
            loadingLabel={tb('reverting')}
            disabled={busy}
            onClick={() => run('revert', () => api.revert(booking.id, t('revertError')), t('reverted'))}
          >
            <RotateCcw aria-hidden="true" />
            {t('revert')}
          </Button>
        </>
      )}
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
              loading={active === 'complete-held'}
              loadingLabel={tb('completing')}
              disabled={busy || !formValid}
              onClick={() => complete(false)}
            >
              {t('completeNoCharge')}
            </Button>
            <Button
              size="lg"
              loading={active === 'complete-charge'}
              loadingLabel={tb('completing')}
              disabled={busy || !formValid}
              onClick={() => complete(true)}
            >
              {t('completeCharge')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
