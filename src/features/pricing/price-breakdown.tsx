'use client';
import { useTranslations } from 'next-intl';
import type { CostPolicyLineRes, DiscountRecordRes } from '@/lib/api/core/data-contracts';
import { discountSteps } from '@/lib/api/cost';
import { useFormat } from '@/hooks/use-format';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

export interface PriceLike {
  baseCost: number;
  policyLines?: CostPolicyLineRes[] | null;
  subtotal: number;
  discounts?: DiscountRecordRes[] | null;
  final: number;
}

/**
 * Itemised price exactly as zinc computed it: base, policy adjustments
 * (plain), subtotal, then each discount with the pre-discount amount struck
 * out (the strikeout is the DISCOUNT signature), ending on zinc's `final`.
 */
export function PriceBreakdown({
  price,
  className,
  finalLabel,
  emphasis = false,
}: {
  price: PriceLike;
  className?: string;
  finalLabel?: string;
  /** checkout: the total is the headline (display type, large), the line items step back */
  emphasis?: boolean;
}) {
  const t = useTranslations('schedules.breakdown');
  const f = useFormat();
  const signed = (d: number) => `${d >= 0 ? '+' : '−'}${f.money(Math.abs(d))}`;
  const discountLabel = (d: DiscountRecordRes) =>
    d.type === 'Flat' ? `−${f.money(d.amount)}` : `−${f.number(d.amount * 100)}%`;
  // line values read at 15px in ink under the headline total; the labels stay muted
  const val = emphasis ? 'text-[15px] text-foreground' : undefined;
  const lines = price.policyLines ?? [];
  const steps = discountSteps(price.subtotal, price.final, price.discounts);

  return (
    <dl className={cn('tabular flex flex-col gap-2 text-sm', className)}>
      <div className="flex items-center justify-between gap-6">
        <dt className="text-muted-foreground">{t('base')}</dt>
        <dd className={val}>{f.money(price.baseCost)}</dd>
      </div>
      {lines.map((line, i) => (
        <div key={`${line.name}-${i}`} className="flex items-center justify-between gap-6">
          <dt className="text-muted-foreground">{line.name}</dt>
          <dd className={val}>{signed(line.delta)}</dd>
        </div>
      ))}
      {lines.length > 0 ? (
        <div className="flex items-center justify-between gap-6 font-medium">
          <dt>{t('subtotal')}</dt>
          <dd>{f.money(price.subtotal)}</dd>
        </div>
      ) : null}
      {steps.map((s, i) => (
        <div key={`${s.discount.name}-${i}`} className="flex items-start justify-between gap-6">
          <dt className="flex flex-col">
            <span className="font-medium">{s.discount.name}</span>
            {s.discount.description ? (
              <span className="text-muted-foreground text-xs">{s.discount.description}</span>
            ) : null}
          </dt>
          <dd className="flex flex-col items-end">
            <span className="text-success">{discountLabel(s.discount)}</span>
            <span>
              <s className="text-muted-foreground">{f.money(s.before)}</s> {f.money(s.after)}
            </span>
          </dd>
        </div>
      ))}
      <Separator />
      <div
        className={cn(
          'flex items-center justify-between gap-6',
          emphasis ? 'font-display text-2xl font-extrabold' : 'text-base font-semibold',
        )}
      >
        <dt>{finalLabel ?? t('final')}</dt>
        <dd data-testid="price-final">{f.money(price.final)}</dd>
      </div>
    </dl>
  );
}
