'use client';
import { ChevronRight, Info, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFormat } from '@/hooks/use-format';
import { track } from '@/lib/analytics';
import { cn } from '@/lib/utils';
import { PriceBreakdown } from '@/features/pricing/price-breakdown';
import type { Slot } from './load';
import { queueLevel } from './queue';
import { ReleaseBadge } from './release-badge';

const QUEUE_TONE = {
  short: 'bg-success-soft text-success-soft-foreground',
  busy: 'bg-warning-soft text-warning-soft-foreground',
  veryBusy: 'bg-danger-soft text-danger-soft-foreground',
} as const;

const QUEUE_DOT = { short: 'bg-success', busy: 'bg-warning', veryBusy: 'bg-destructive' } as const;

/**
 * One departure (Mobbin refs: Klook / American Airlines departure rows).
 * Time leads; queue + release are secondary; the exact price and the Buy
 * action sit on the right where the thumb lands.
 */
export function SlotCard({
  slot,
  dateLabel,
  buyHref,
  odds,
}: {
  slot: Slot;
  dateLabel: string;
  buyHref: string;
  odds?: React.ReactNode;
}) {
  const t = useTranslations('schedules');
  const tf = useTranslations('flow');
  const f = useFormat();
  const level = queueLevel(slot.count.total);
  const price = slot.price;
  const discounted = price != null && price.final < price.subtotal;

  return (
    <li
      className="group bg-card relative flex items-stretch gap-3 rounded-2xl border p-4 shadow-xs transition-shadow hover:shadow-md"
      data-testid="slot"
      data-time={slot.time}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline gap-2">
          <span className="tabular text-2xl font-semibold tracking-tight">
            {f.clock(slot.time, { hourCycle: 'h12' })}
          </span>
          <span className="text-muted-foreground text-xs">{dateLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
              QUEUE_TONE[level],
            )}
            title={tf(`queue${level === 'short' ? 'Short' : level === 'busy' ? 'Busy' : 'VeryBusy'}`)}
          >
            <span className={cn('size-1.5 rounded-full', QUEUE_DOT[level])} aria-hidden="true" />
            <Users className="size-3" aria-hidden="true" />
            {t('ticketsInQueue', { count: slot.count.total })}
          </span>
          {slot.count.priority != null && slot.count.normal != null ? (
            <span
              className="text-muted-foreground text-xs"
              aria-label={t('queueSplitAria', { priority: slot.count.priority, normal: slot.count.normal })}
            >
              {t('queueSplit', { priority: slot.count.priority, normal: slot.count.normal })}
            </span>
          ) : null}
          {slot.awaitingRelease ? <ReleaseBadge /> : null}
        </div>
        {odds}
      </div>

      <div className="flex shrink-0 flex-col items-end justify-between gap-2">
        {price != null ? (
          <Popover>
            <PopoverTrigger
              className="focus-visible:ring-ring flex flex-col items-end rounded-lg px-1 text-right focus-visible:ring-2 focus-visible:outline-none"
              aria-label={`${f.money(price.final)} — ${t('breakdown.open')}`}
            >
              <span className="tabular flex items-center gap-1 text-lg font-semibold">
                {f.money(price.final)}
                <Info className="text-muted-foreground size-3.5" aria-hidden="true" />
              </span>
              {discounted ? <s className="tabular text-muted-foreground text-sm">{f.money(price.subtotal)}</s> : null}
            </PopoverTrigger>
            <PopoverContent side="top" align="end" collisionPadding={16} className="w-80 max-w-[calc(100vw-2rem)]">
              <PriceBreakdown price={price} />
            </PopoverContent>
          </Popover>
        ) : (
          <span className="text-destructive text-sm font-medium">{t('priceUnavailable')}</span>
        )}
        {price != null ? (
          <Link
            href={buyHref}
            onClick={() => track('Select Date To Buy')}
            className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-11 items-center gap-1 rounded-full pr-3 pl-5 text-sm font-semibold shadow-sm transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {t('buy')}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </li>
  );
}
