'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/data/status-badge';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { DiscountPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { DeleteDiscountDialog } from './delete-dialog';
import { DiscountFormDialog } from './discount-form-dialog';
import { buildToggleReq, displayDiscount, matcherChips } from './logic';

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
    <li
      className="bg-card flex flex-col gap-4 rounded-2xl border p-4 shadow-xs"
      data-testid="discount-card"
      data-discount-name={name}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-base leading-tight font-semibold break-words">{name}</h2>
          <p className="text-muted-foreground text-sm break-words">{d.record.description}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {d.record.type ? <Badge variant="secondary">{ts(`discountType.${d.record.type}`)}</Badge> : null}
          <StatusBadge tone={enabled ? 'success' : 'neutral'}>{ts(`discountEnabled.${String(!enabled)}`)}</StatusBadge>
        </div>
      </div>

      <p className="tabular text-lg font-semibold">{t('providesDiscount', { amount: displayDiscount(d.record, f) })}</p>

      <div className="flex flex-col gap-2">
        <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{to('appliesTo')}</h3>
        {matches.length === 0 ? (
          <p className="text-sm">{ts(`discountMode.${d.target.matchMode ?? 'None'}`)}</p>
        ) : (
          <ul className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
            {matches.map((m, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-lg border px-2 py-1">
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
          <ul className="flex flex-wrap gap-1.5" aria-label={to('everySlot')}>
            {chips.map((c, i) => (
              <li key={i}>
                <Badge variant="outline" className="tabular">
                  {c}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">{to('everySlot')}</p>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <Switch
            checked={enabled}
            disabled={busy}
            onCheckedChange={toggle}
            aria-label={to('enableSwitch', { name })}
            data-testid="discount-switch"
          />
          {ts(`discountEnabled.${String(!enabled)}`)}
        </label>
        <div className="flex items-center gap-2">
          <DiscountFormDialog discount={d} />
          <DeleteDiscountDialog discount={d} />
        </div>
      </div>
    </li>
  );
}
