'use client';
import { ArrowRight, CircleAlert, CircleCheck, Hourglass, Info, Zap } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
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

/** The one marker for a priority booking: a 24px bolt chip (the word is for screen readers and the tooltip). */
export function PriorityBadge({ className }: { className?: string }) {
  const t = useTranslations('bookingActions.priority');
  return (
    <span
      title={t('badge')}
      data-testid="priority-badge"
      className={cn(
        'bg-catch text-catch-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-full',
        className,
      )}
    >
      <Zap className="size-3.5 fill-current" aria-hidden="true" />
      <span className="sr-only">{t('badge')}</span>
    </span>
  );
}

const NOTE_TONE: Record<Tone, string> = {
  success: 'bg-success-soft text-success-soft-foreground',
  warning: 'bg-warning-soft text-warning-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
  info: 'bg-info-soft text-info-soft-foreground',
  neutral: 'bg-secondary text-foreground/80',
  primary: 'bg-primary text-primary-foreground',
};

const NOTE_ICON: Record<Tone, typeof Info> = {
  success: CircleCheck,
  warning: CircleAlert,
  danger: CircleAlert,
  info: Info,
  neutral: Info,
  primary: Info,
};

/**
 * One plain sentence under the status pill (Mobbin refs: Klook e-ticket status band, Stripe one-badge-per-row).
 * It folds what used to be three more pills into words: the payment state of a card booking (CARD-V1 6.5: waiting,
 * paused, buying, held, paid, a payment issue, not charged, a refund) and "waiting for KTMB release". "Paused" is a
 * link to the manage-card page, the one place the customer can fix it. A wallet booking that is not waiting for
 * release has nothing to say beyond its status, so it renders nothing.
 */
export function StatusNote({
  booking,
  card,
  awaitingRelease = false,
  className,
}: {
  booking: Booking;
  card: ViewerCard;
  awaitingRelease?: boolean;
  className?: string;
}) {
  const t = useTranslations('bookingActions.paymentChip');
  const tn = useTranslations('trips.statusNote');
  const tr = useTranslations('bookings.release');
  const f = useFormat();
  const chip = paymentChip(booking, card);
  if (chip == null && !awaitingRelease) return null;
  // "Paid · $10.80 · Visa ending 4242": the state, then the amount and the card zinc names, when it names them
  const pay = chip
    ? [
        t(chip.kind),
        chip.amount != null ? f.money(chip.amount) : null,
        chip.card
          ? chip.card.brand
            ? t('cardEndingBrand', { brand: chip.card.brand, last4: chip.card.last4 })
            : t('cardEnding', { last4: chip.card.last4 })
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null;
  // a waiting booking says both things at once: "Waiting for KTMB release · not charged yet"
  const sentence =
    awaitingRelease && chip?.kind === 'waiting'
      ? `${tr('badge')} · ${tn('notChargedYet')}`
      : [awaitingRelease ? tr('badge') : null, pay].filter(Boolean).join(' · ');
  const tone: Tone = chip?.tone ?? 'info';
  const Icon = awaitingRelease && (chip == null || chip.tone === 'info') ? Hourglass : NOTE_ICON[tone];
  const text = chip?.href ? (
    <Link href={chip.href} className="underline underline-offset-2 hover:no-underline">
      {sentence}
    </Link>
  ) : (
    sentence
  );
  return (
    <p
      className={cn(
        'flex items-start gap-2 rounded-xl px-3 py-2 text-sm leading-snug font-medium',
        NOTE_TONE[tone],
        className,
      )}
      data-testid={chip ? 'payment-chip' : 'status-note'}
      data-kind={chip?.kind ?? 'release'}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{text}</span>
    </p>
  );
}
