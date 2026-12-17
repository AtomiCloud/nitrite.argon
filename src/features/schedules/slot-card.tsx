'use client';
import { ChevronRight, Info, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { RowCell, RowHead, RowHeadCell, RowItem } from '@/components/data/row-list';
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
  index = 0,
}: {
  slot: Slot;
  /** position in the list, staggers the entry animation */
  index?: number;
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
    <RowItem
      className="pop-in lg:py-4"
      style={{ '--i': index } as React.CSSProperties}
      data-testid="slot"
      data-time={slot.time}
    >
      <RowCell area="title">
        <div className="flex items-baseline gap-2 lg:flex-col lg:gap-1">
          <span className="font-display tabular text-[1.9rem] leading-none font-extrabold tracking-tight whitespace-nowrap md:text-4xl">
            {f.clock(slot.time, { hourCycle: 'h12' })}
          </span>
          <span className="text-foreground/70 hidden text-sm font-medium sm:inline">{dateLabel}</span>
        </div>
      </RowCell>
      <RowCell area="sub" className="flex flex-col items-start gap-2 max-lg:mt-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold',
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
              className="text-foreground/75 text-[13px]"
              aria-label={t('queueSplitAria', { priority: slot.count.priority, normal: slot.count.normal })}
            >
              {t('queueSplit', { priority: slot.count.priority, normal: slot.count.normal })}
            </span>
          ) : null}
          {slot.awaitingRelease ? <ReleaseBadge /> : null}
        </div>
        {odds}
      </RowCell>

      <RowCell
        area="value"
        interactive
        className="flex flex-col items-end gap-2 max-lg:self-stretch lg:flex-row lg:items-center lg:justify-end lg:gap-4"
      >
        {price != null ? (
          <Popover>
            <PopoverTrigger
              className="focus-visible:ring-ring flex flex-col items-end rounded-lg px-1 text-right focus-visible:ring-2 focus-visible:outline-none"
              aria-label={`${f.money(price.final)} — ${t('breakdown.open')}`}
            >
              <span className="font-display tabular flex items-center gap-1 text-xl font-extrabold">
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
            className="bg-primary text-primary-foreground focus-visible:ring-ring inline-flex h-11 items-center gap-1 rounded-xl pr-3 pl-5 text-sm font-bold shadow-[0_3px_0_0_var(--primary-deep)] transition-transform hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:translate-y-[3px] active:shadow-none"
          >
            {t('buy')}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </RowCell>
    </RowItem>
  );
}

/** Desktop columns of the departures list: time · queue · price + Buy. */
export const SLOT_COLS = 'minmax(10rem,auto) minmax(0,1fr) minmax(14rem,auto)';

export function SlotListHead() {
  const tf = useTranslations('flow');
  return (
    <RowHead>
      <RowHeadCell>{tf('colDeparture')}</RowHeadCell>
      <RowHeadCell>{tf('colQueue')}</RowHeadCell>
      <RowHeadCell align="end">{tf('colPrice')}</RowHeadCell>
    </RowHead>
  );
}
