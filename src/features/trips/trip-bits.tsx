'use client';
import { ArrowRight, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/data/status-badge';
import { cn } from '@/lib/utils';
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
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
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
        'bg-catch text-catch-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        className,
      )}
    >
      <Zap className="size-3 fill-current" aria-hidden="true" />
      {t('badge')}
    </span>
  );
}
