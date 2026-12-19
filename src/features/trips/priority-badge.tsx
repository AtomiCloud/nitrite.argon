'use client';
import { Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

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
