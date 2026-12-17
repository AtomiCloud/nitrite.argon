'use client';
import { ChevronUp, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { useFormat } from '@/hooks/use-format';
import { PriceBreakdown } from '@/features/pricing/price-breakdown';
import type { CostSummary } from './model';

export interface PriorityLine {
  free: boolean;
  fee: number;
}

/**
 * The price, itemised: base, adjustments, discounts, the booking cost, the optional priority line and "You save".
 * One component for the desktop summary card AND the phone sheet, so the two can never disagree (no duplicate maths).
 */
export function PriceSummary({
  cost,
  priority,
  total,
  bookingCostLabel,
}: {
  cost: CostSummary;
  /** the priority fee the customer opted into, or null */
  priority: PriorityLine | null;
  /** cost.final + the priority fee */
  total: number;
  bookingCostLabel: string;
}) {
  const t = useTranslations('bookings.purchase');
  const tp = useTranslations('purchaseFlow');
  const f = useFormat();
  const discount = cost.subtotal - cost.final;
  return (
    <div className="flex flex-col gap-3">
      <PriceBreakdown price={cost} finalLabel={bookingCostLabel} emphasis />
      {priority ? (
        <dl className="tabular flex flex-col gap-2 border-t pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('priorityLine')}</dt>
            <dd className="text-[15px]">{priority.free ? t('priorityFree') : `+${f.money(priority.fee)}`}</dd>
          </div>
          <div className="font-display flex justify-between text-2xl font-extrabold">
            <dt>{t('totalWithPriority')}</dt>
            <dd data-testid="price-total">{f.money(total)}</dd>
          </div>
        </dl>
      ) : null}
      {discount > 0 ? (
        <p
          className="bg-success-soft text-success-soft-foreground flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium"
          data-testid="you-save"
        >
          <Tag className="size-4 shrink-0" aria-hidden="true" />
          <span>
            {tp.rich('youSave', {
              amount: f.money(discount),
              b: chunks => <b className="tabular font-bold">{chunks}</b>,
            })}
          </span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Phone only: the sticky bar's total becomes a button that opens the price summary as a bottom sheet, in place
 * (Mobbin ref: Klook price sheet, "See details ⌃"). Without it the summary sits about three screens below the fold.
 * `children` is the trigger's visible content; the trigger is at least 44px tall.
 */
export function PriceSummarySheet({
  caption,
  total,
  summary,
}: {
  /** the small line over the total ("Total" / "Total if we secure your seat") */
  caption: string;
  total: string;
  /** the same `PriceSummary` the desktop card shows */
  summary: React.ReactNode;
}) {
  const t = useTranslations('purchaseFlow');
  const tf = useTranslations('flow');
  return (
    <Drawer autoFocus>
      <DrawerTrigger asChild>
        <button
          type="button"
          data-testid="price-summary-trigger"
          className="focus-visible:outline-ink -ml-2 flex min-h-11 min-w-0 flex-1 flex-col items-start rounded-xl px-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span className="text-muted-foreground text-xs">{caption}</span>
          <span className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="font-display tabular text-2xl leading-none font-extrabold" data-testid="sticky-total">
              {total}
            </span>
            <span className="text-primary inline-flex items-center text-xs font-bold" data-testid="see-details">
              {t('seeDetails')}
              <ChevronUp className="size-3.5" aria-hidden="true" />
            </span>
          </span>
        </button>
      </DrawerTrigger>
      <DrawerContent data-testid="price-summary-sheet" className="pb-safe">
        <DrawerHeader className="group-data-[vaul-drawer-direction=bottom]/drawer-content:text-left">
          <DrawerTitle className="font-display text-xl font-extrabold">{tf('priceSummary')}</DrawerTitle>
          <DrawerDescription className="sr-only">{t('summaryHint')}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pb-2">{summary}</div>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline" className="h-12 w-full">
              {t('closeSheet')}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
