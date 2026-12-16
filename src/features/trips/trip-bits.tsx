'use client';
import { ArrowRight, Zap } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/data/status-badge';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import type { Booking } from './model';
import { paymentChip, type ViewerCard } from './payment-chip';
import { statusTone } from './status';

/**
 * Dialog footer that stays reachable on phones: dialogs scroll inside
 * `max-h-[90dvh]`, and the primary action must not scroll out of view.
 */
export const STICKY_FOOTER = 'bg-background sticky -bottom-6 -mx-6 -mb-6 rounded-b-lg border-t px-6 pt-4 pb-6';

/** "Woodlands → JB Sentral" (or the reverse), the card title in argon. */
export function RouteTitle({ direction, className }: { direction: string | null | undefined; className?: string }) {
  const t = useTranslations('bookingActions.card');
  const wToJ = direction === 'WToJ';
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-1.5', className)} data-testid="trip-route">
      <span>{wToJ ? t('woodlands') : t('jbSentral')}</span>
      <ArrowRight className="size-4 shrink-0 opacity-70" aria-hidden="true" />
      <span>{wToJ ? t('jbSentral') : t('woodlands')}</span>
    </span>
  );
}

export function StatusPill({ status, className }: { status: string | null | undefined; className?: string }) {
  const t = useTranslations('status.booking');
  const label = status ? (t.has(status as never) ? t(status as never) : status) : '—';
  return (
    <StatusBadge tone={statusTone(status)} className={className}>
      {label}
    </StatusBadge>
  );
}

/** The one marker for a priority booking, used on every card and the detail header. */
export function PriorityBadge({ className }: { className?: string }) {
  const t = useTranslations('bookingActions.priority');
  return (
    <span
      className={cn(
        'bg-catch text-catch-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        className,
      )}
    >
      <Zap className="size-3 fill-current" aria-hidden="true" />
      {t('badge')}
    </span>
  );
}

/**
 * The payment chip of a card booking (CARD-V1 6.5): waiting, paused, buying, paid, not charged, refund. "Paused" is a
 * link to the manage-card page, the one place the customer can fix it. Wallet bookings have no chip.
 */
export function PaymentChip({ booking, card, className }: { booking: Booking; card: ViewerCard; className?: string }) {
  const t = useTranslations('bookingActions.paymentChip');
  const f = useFormat();
  const chip = paymentChip(booking, card);
  if (chip == null) return null;
  const { kind, last4, amount } = chip;
  const label =
    kind === 'paid'
      ? amount != null && last4
        ? t('paidWithCard', { amount: f.money(amount), last4 })
        : amount != null
          ? t('paidAmount', { amount: f.money(amount) })
          : last4
            ? t('paidCard', { last4 })
            : t('paid')
      : kind === 'refundSent'
        ? last4
          ? t('refundSentTo', { last4 })
          : t('refundSent')
        : t(kind);
  const badge = (
    <StatusBadge tone={chip.tone} className={className}>
      {label}
    </StatusBadge>
  );
  return (
    <span data-testid="payment-chip" data-kind={kind}>
      {chip.href ? (
        <Link
          href={chip.href}
          className="focus-visible:ring-ring inline-flex min-h-6 items-center rounded-full underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          {badge}
        </Link>
      ) : (
        badge
      )}
    </span>
  );
}
