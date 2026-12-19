'use client';
import { AlertTriangle, Clock, Trash2, TrendingUp, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
import type { Booking } from './model';
import { problemMessage } from '@/lib/api/problem';
import { bookingApi } from './api';
import { NameChip, NameConfirm } from './name-confirm';
import { STICKY_FOOTER } from './trip-bits';
import { ownerScope, type Actor } from './types';

/**
 * Cancel a Pending booking (argon CancelBooking): step 1 tells the customer
 * why waiting usually pays off (most tickets appear 1-2 days out), step 2
 * makes them type the passenger's name before the refund-and-leave-queue.
 */
export function CancelDialog({
  booking,
  actor,
  triggerClassName,
}: {
  booking: Booking;
  actor: Actor;
  triggerClassName?: string;
}) {
  const t = useTranslations('bookingActions.cancel');
  const ta = useTranslations('actions');
  const tb = useTranslations('busy');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'education' | 'confirm'>('education');
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // a failed cancellation stays in the sheet, in the sticky bar above the actions: a toast would sit over the sheet's header on a short phone
  const [error, setError] = useState<string | null>(null);
  const name = booking.passenger.fullName ?? '';
  const valid = typed === name;

  function onOpenChange(next: boolean) {
    if (submitting) return;
    setOpen(next);
    if (!next) {
      setStep('education');
      setTyped('');
      setError(null);
    }
  }

  function stay() {
    onOpenChange(false);
    toast.info(t('stayToast'));
  }

  async function cancel() {
    if (!valid || submitting) return;
    setSubmitting(true);
    setError(null);
    const r = await bookingApi().cancel(booking.id, ownerScope(actor), t('error'));
    setSubmitting(false);
    if (!r.ok) {
      console.error(r.problem);
      setError(problemMessage(r.problem));
      return;
    }
    toast.info(t('success'));
    onOpenChange(false);
    router.refresh();
  }

  const cards = [
    { icon: Users, title: t('peakTitle'), body: t('peakDesc'), tone: 'bg-info-soft text-info-soft-foreground' },
    {
      icon: TrendingUp,
      title: t('windowTitle'),
      body: t('windowDesc'),
      tone: 'bg-success-soft text-success-soft-foreground',
    },
    {
      icon: Clock,
      title: t('patienceTitle'),
      body: t('patienceDesc'),
      tone: 'bg-warning-soft text-warning-soft-foreground',
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className={`text-destructive hover:text-destructive h-11 ${triggerClassName ?? ''}`}
          data-testid="cancel-booking"
        >
          <Trash2 aria-hidden="true" />
          {ta('cancel')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        {step === 'education' ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('educationTitle')}</DialogTitle>
              <DialogDescription>{t('eduSubheading')}</DialogDescription>
            </DialogHeader>
            <p className="text-base font-semibold">{t('eduHeading')}</p>
            <ul className="grid gap-3 sm:grid-cols-3">
              {cards.map(c => (
                <li
                  key={c.title}
                  className="flex gap-3 rounded-xl border p-3 sm:flex-col sm:items-center sm:text-center"
                >
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${c.tone}`}>
                    <c.icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-semibold">{c.title}</p>
                    <p className="text-muted-foreground text-sm">{c.body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Alert className="border-warning/50 bg-warning-soft text-warning-soft-foreground">
              <Clock />
              <AlertTitle>{t('proTipTitle')}</AlertTitle>
              <AlertDescription className="text-warning-soft-foreground/90">
                <p>
                  {t('proTipBody')} <strong>{t('proTipEmphasis')}</strong>
                </p>
              </AlertDescription>
            </Alert>
            {/* long Malay labels ("Kekalkan Tempahan Saya & Tunggu") wrap inside the button instead of widening the dialog */}
            <DialogFooter
              className={`${STICKY_FOOTER} flex-col sm:flex-row-reverse sm:justify-start [&>button]:h-auto [&>button]:min-h-12 [&>button]:py-2.5 [&>button]:text-center [&>button]:whitespace-normal`}
            >
              <Button size="lg" className="sm:flex-1" onClick={stay}>
                <Clock aria-hidden="true" />
                {t('keepWait')}
              </Button>
              <Button size="lg" variant="outline" className="sm:flex-1" onClick={() => setStep('confirm')}>
                <Trash2 aria-hidden="true" />
                {t('stillCancel')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('title')}</DialogTitle>
              {/* a card booking is only charged when our robot buys the ticket, so a Pending one has nothing to refund */}
              <DialogDescription>
                {t(booking.paymentMethod === 'card' ? 'introCard' : 'intro', { name })}
              </DialogDescription>
            </DialogHeader>
            <Alert>
              <AlertTriangle />
              <AlertTitle>{t('takeNoteTitle')}</AlertTitle>
              <AlertDescription>{t('takeNoteBody')}</AlertDescription>
            </Alert>
            <p>
              {t('typeNameBefore')} <NameChip>{name}</NameChip> {t('typeNameAfter')}
            </p>
            <NameConfirm name={name} value={typed} onChange={setTyped} hint={t('typeNameError')} onEnter={cancel} />
            {/* the sticky bar carries the error too, so it stays on screen above the actions however the sheet scrolls */}
            <div className={`${STICKY_FOOTER} flex flex-col gap-3`}>
              {error ? (
                <Alert variant="destructive" data-testid="cancel-error">
                  <AlertTriangle />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}
              <DialogFooter className="sm:flex-row">
                <Button
                  size="lg"
                  variant="outline"
                  className="sm:flex-1"
                  onClick={() => {
                    setError(null);
                    setStep('education');
                  }}
                  disabled={submitting}
                >
                  {ta('back')}
                </Button>
                <Button
                  size="lg"
                  variant="destructive"
                  className="sm:flex-1"
                  onClick={cancel}
                  loading={submitting}
                  loadingLabel={tb('cancelling')}
                  disabled={!valid}
                  data-testid="confirm-cancel"
                >
                  {t('confirmButton')}
                </Button>
              </DialogFooter>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
