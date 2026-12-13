'use client';
import { Loader2, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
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
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { BookingPrincipalRes, PriorityEligibilityRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { STICKY_FOOTER } from './trip-bits';
import type { Actor } from './types';

/**
 * "Upgrade to priority" for a Pending, non-priority booking (argon
 * PrioritizeBooking). Renders nothing until zinc confirms the CALLING user is
 * eligible right now; a failed read degrades to hidden. The only ineligible
 * state worth surfacing is a full timeslot queue.
 */
export function PrioritizeDialog({
  booking,
  actor,
  triggerClassName,
}: {
  booking: BookingPrincipalRes;
  actor: Actor;
  triggerClassName?: string;
}) {
  const t = useTranslations('bookingActions.priority');
  const f = useFormat();
  const router = useRouter();
  const [eligibility, setEligibility] = useState<PriorityEligibilityRes | null>(null);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const candidate = booking.status === 'Pending' && !booking.priority;
  // owner-or-admin scoping shared by the eligibility read and prioritize
  const scope = actor.isAdmin ? { userId: booking.userId ?? undefined } : { userId: actor.userId };

  useEffect(() => {
    if (!candidate) return;
    let live = true;
    (async () => {
      const api = browserApi();
      // booking-scoped (zinc PR #42): hour policies evaluated against THIS timeslot + slotCap/slotsLeft;
      // degrades to the generic endpoint on an older zinc without the route
      let r = await callApi(() => api.vBookingPriorityEligibilityDetail2(booking.id, '1', scope), t('error'));
      if (!r.ok) r = await callApi(() => api.vBookingPriorityEligibilityDetail('1'), t('error'));
      if (!live) return;
      if (r.ok) setEligibility(r.data);
      else console.error(r.problem);
    })();
    return () => {
      live = false;
    };
    // scope is derived from the same two inputs as the deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id, candidate, actor.isAdmin, actor.userId, booking.userId]);

  if (!candidate || eligibility == null) return null;

  if (eligibility.eligible === false && eligibility.slotsLeft === 0) {
    return <p className="text-muted-foreground text-sm">{t('queueFull')}</p>;
  }
  if (eligibility.eligible !== true) return null;

  // free:true = this user boosts free: every fee mention swaps to the "free" copy
  const free = eligibility.free === true;
  const fee = f.money(eligibility.fee ?? 0);

  async function prioritize() {
    setSubmitting(true);
    const r = await callApi(() => browserApi().vBookingPrioritizeCreate(booking.id, '1', scope), t('error'));
    setSubmitting(false);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.success(t('success'));
    setOpen(false);
    // refreshes the booking (priority flag + badge) and, via the reload, the queue position
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={o => !submitting && setOpen(o)}>
      <DialogTrigger asChild>
        <Button variant="outline" className={`h-11 ${triggerClassName ?? ''}`} data-testid="prioritize-booking">
          <Zap className="text-catch" aria-hidden="true" />
          {free ? t('upgradeTriggerFree') : t('upgradeTrigger', { fee })}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('upgradeTitle')}</DialogTitle>
          <DialogDescription>{free ? t('upgradeBodyFree') : t('upgradeBody', { fee })}</DialogDescription>
        </DialogHeader>
        {eligibility.slotsLeft != null && eligibility.slotCap != null ? (
          <p className="text-muted-foreground text-sm">
            {t('slotsLeft', { left: eligibility.slotsLeft, cap: eligibility.slotCap })}
          </p>
        ) : null}
        <DialogFooter className={STICKY_FOOTER}>
          <Button
            size="lg"
            className="w-full"
            onClick={prioritize}
            disabled={submitting}
            data-testid="confirm-prioritize"
          >
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Zap aria-hidden="true" />}
            {free ? t('upgradeConfirmFree') : t('upgradeConfirm', { fee })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
