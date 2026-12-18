'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { RowCell, RowHead, RowHeadCell, RowItem } from '@/components/data/row-list';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { DiscountPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { DeleteDiscountDialog } from './delete-dialog';
import { DiscountFormDialog } from './discount-form-dialog';
import { buildToggleReq, displayDiscount, matcherChips } from './logic';
import { BrandLoader } from '@/components/brand/brand-loader';

export function DiscountCard({ discount: d }: { discount: DiscountPrincipalRes }) {
  const t = useTranslations('discounts.list');
  const to = useTranslations('adminOps.discounts');
  const tm = useTranslations('discounts.matchers');
  const tp = useTranslations('admin.costs.policies');
  const ts = useTranslations('status');
  const tDay = useTranslations('stats.days');
  const tDir = useTranslations('bookings.list');
  const f = useFormat();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const enabled = !d.status.disabled;
  const name = d.record.name ?? '';

  const chips = matcherChips(d.record, {
    calendarDate: x => f.calendarDate(x),
    clock: x => f.clock(x),
    dateTime: x => f.dateTime(x),
    day: x => tDay(x),
    direction: x => tDir(x === 'WToJ' ? 'woodlandsToJb' : 'jbToWoodlands'),
    leadAtLeast: hours => tm('leadAtLeast', { hours }),
    fromDate: date => tp('fromDate', { date }),
    untilDate: date => tp('untilDate', { date }),
  });
  const matches = d.target.matches ?? [];

  async function toggle(next: boolean) {
    if (busy) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vDiscountUpdate(d.id, '1.0', buildToggleReq(d, next)), t('updateError'));
    setBusy(false);
    if (r.ok) {
      toast.info(r.data.status.disabled ? t('disabledToast') : t('enabledToast'));
      router.refresh();
    } else {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
    }
  }

  return (
    <RowItem data-testid="discount-card" data-discount-name={name} muted={!enabled}>
      <RowCell area="title">
        <h2 className="font-display text-base leading-tight font-extrabold break-words">{name}</h2>
        {d.record.description ? (
          <p className="text-muted-foreground mt-0.5 text-sm break-words">{d.record.description}</p>
        ) : null}
        {d.record.type ? (
          <Badge variant="secondary" className="mt-1.5">
            {ts(`discountType.${d.record.type}`)}
          </Badge>
        ) : null}
      </RowCell>

      <RowCell area="value" align="end">
        <span className="sr-only">{t('providesDiscount', { amount: displayDiscount(d.record, f) })}</span>
        <span aria-hidden="true" className="font-display tabular text-primary text-xl font-extrabold">
          {displayDiscount(d.record, f)}
        </span>
      </RowCell>

      <RowCell area="meta" className="flex flex-col gap-1.5 max-lg:mt-2">
        <span className="text-muted-foreground text-xs font-semibold lg:sr-only">{to('appliesTo')}</span>
        {matches.length === 0 ? (
          <p className="text-sm">{ts(`discountMode.${d.target.matchMode ?? 'None'}`)}</p>
        ) : (
          <ul className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
            {matches.map((m, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <span className="flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs">
                  {m.matchType === 'UserId'
                    ? to('matchTypeUserId')
                    : m.matchType
                      ? ts(`discountMatchType.${m.matchType}`)
                      : ''}
                  <Badge>{m.value}</Badge>
                </span>
                {i !== matches.length - 1 ? (
                  <span className="text-muted-foreground text-xs font-medium">
                    {d.target.matchMode === 'All' ? t('and') : t('or')}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {chips.length > 0 ? (
          <ul className="flex flex-wrap gap-1" aria-label={to('everySlot')}>
            {chips.map((c, i) => (
              <li key={i}>
                <Badge variant="outline" className="tabular">
                  {c}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">{to('everySlot')}</p>
        )}
      </RowCell>

      <RowCell area="tags" interactive>
        <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium lg:min-h-9">
          <Switch
            checked={enabled}
            disabled={busy}
            aria-busy={busy || undefined}
            onCheckedChange={toggle}
            aria-label={to('enableSwitch', { name })}
            data-testid="discount-switch"
          />
          {ts(`discountEnabled.${String(!enabled)}`)}
          {busy ? <BrandLoader className="size-3.5" /> : null}
        </label>
      </RowCell>

      <RowCell area="actions" interactive className="max-lg:[&>*]:flex-none">
        <DiscountFormDialog discount={d} />
        <DeleteDiscountDialog discount={d} />
      </RowCell>
    </RowItem>
  );
}

/** Desktop columns of the discounts list. */
export const DISCOUNT_COLS = 'minmax(0,1.3fr) 6.5rem minmax(0,1.6fr) 9rem auto';

export function DiscountListHead() {
  const to = useTranslations('adminOps.discounts');
  return (
    <RowHead>
      <RowHeadCell>{to('colDiscount')}</RowHeadCell>
      <RowHeadCell align="end">{to('colAmount')}</RowHeadCell>
      <RowHeadCell>{to('appliesTo')}</RowHeadCell>
      <RowHeadCell>{to('colStatus')}</RowHeadCell>
      <RowHeadCell />
    </RowHead>
  );
}
