'use client';
import { Zap } from 'lucide-react';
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
import type { Booking, PriorityEligibility } from './model';
import { problemMessage } from '@/lib/api/problem';
import { bookingApi } from './api';
import { canonicalAmount } from '@/features/purchase/quote';
import { canOfferPriority } from './priority-offer';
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
  ownerId,
  triggerClassName,
}: {
  booking: Booking;
  actor: Actor;
  /** the booking's owner as BookingDetail resolved it (principal userId, else the joined user); undefined = unknown */
  ownerId?: string | null;
  triggerClassName?: string;
}) {
  const t = useTranslations('bookingActions.priority');
  const tb = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();
  const [eligibility, setEligibility] = useState<PriorityEligibility | null>(null);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // bumped when zinc says the fee moved, so the price on screen is read again
  const [reload, setReload] = useState(0);

  const candidate = booking.status === 'Pending' && !booking.priority;
  // owner-or-admin scoping shared by the eligibility read and prioritize
  const owner = ownerId ?? booking.userId;
  const scope = actor.isAdmin ? { userId: owner ?? undefined } : { userId: actor.userId };

  useEffect(() => {
    if (!candidate) return;
    let live = true;
    (async () => {
      // booking-scoped first, degrading to the generic endpoint on an older zinc (see bookingApi)
      const r = await bookingApi().priorityEligibility(booking.id, scope, t('error'));
      if (!live) return;
      if (r.ok) setEligibility(r.data);
      else console.error(r.problem);
    })();
    return () => {
      live = false;
    };
    // scope is derived from the same two inputs as the deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id, candidate, actor.isAdmin, actor.userId, owner, reload]);

  if (!candidate || eligibility == null) return null;

  if (eligibility.eligible === false && eligibility.slotsLeft === 0) {
    return <p className="text-muted-foreground text-sm">{t('queueFull')}</p>;
  }
  // unknown owner: treat as the viewer's own (the stricter rule: no paid wallet boost)
  const forSelf = owner == null || owner === actor.userId;
  if (!canOfferPriority(eligibility, { isAdmin: actor.isAdmin, forSelf, paymentMethod: booking.paymentMethod }))
    return null;

  // free:true = this user boosts free: every fee mention swaps to the "free" copy
  const free = eligibility.free === true;
  const fee = f.money(eligibility.fee ?? 0);

  async function prioritize() {
    if (submitting) return;
    setSubmitting(true);
    // the fee on the button is the fee approved: zinc refuses the boost (nothing charged) if it is different by now
    const r = await bookingApi().prioritize(
      booking.id,
      scope,
      t('error'),
      canonicalAmount(free ? 0 : (eligibility?.fee ?? 0)),
    );
    setSubmitting(false);
    if (!r.ok) {
      if (r.problem.code === 'booking_price_changed') {
        toast.warning(t('priceChanged'));
        setReload(n => n + 1);
        return;
      }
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
          <DialogDescription>
            {free
              ? t('upgradeBodyFree')
              : booking.paymentMethod?.toLowerCase() === 'card'
                ? forSelf
                  ? t('upgradeBodyCard', { fee })
                  : t('upgradeBodyCardCustomer', { fee })
                : forSelf
                  ? t('upgradeBody', { fee })
                  : t('upgradeBodyCustomer', { fee })}
          </DialogDescription>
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
            loading={submitting}
            loadingLabel={tb('upgrading')}
            data-testid="confirm-prioritize"
          >
            <Zap aria-hidden="true" />
            {free ? t('upgradeConfirmFree') : t('upgradeConfirm', { fee })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
