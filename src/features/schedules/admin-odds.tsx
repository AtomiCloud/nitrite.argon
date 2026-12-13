'use client';
import { CalendarDate } from '@internationalized/date';
import { Check, Info, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFormat } from '@/hooks/use-format';
import type { BookingStatRes } from '@/lib/api/core/data-contracts';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import {
  oddsClass,
  oddsConfidence,
  oddsTextClass,
  oddsTrackClass,
  predictOdds,
  type OddsContext,
} from '@/lib/stats/prediction';
import { singaporeToday, toZincDate } from '@/lib/time/singapore';

export interface AdminStats {
  rows: BookingStatRes[];
  /** label of the milestone anchoring the range; null = last-30-days fallback */
  milestone: string | null;
}

/**
 * ADMIN-only: historical booking stats fetched ONCE per page (latest
 * milestone not after today → today; else the last 30 days), then each slot's
 * odds recompute client-side against the live queue count (argon /schedules).
 * Failures are silent: odds are an admin nicety, never a page error.
 */
export function useAdminStats(enabled: boolean): AdminStats | null {
  const [stats, setStats] = useState<AdminStats | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      const api = browserApi();
      const today = singaporeToday();
      let from = today.subtract({ days: 30 });
      let milestone: string | null = null;
      const ms = await callApi(() => api.vMilestoneList('1'), 'Failed to load milestones');
      if (ms.ok) {
        let latest: CalendarDate | null = null;
        for (const m of ms.data) {
          const [dd, mm, yy] = (m.date ?? '').split('-').map(Number);
          if (!dd || !mm || !yy) continue;
          const d = new CalendarDate(yy, mm, dd);
          if (d.compare(today) <= 0 && (latest == null || d.compare(latest) > 0)) {
            latest = d;
            milestone = m.label ?? null;
          }
        }
        if (latest != null) from = latest;
      }
      const rows = await callApi(
        () => api.vBookingStatsDetail('1', { after: toZincDate(from), before: toZincDate(today) }),
        'Failed to load booking stats',
      );
      if (!cancelled && rows.ok) setStats({ rows: rows.data, milestone });
      if (!rows.ok) console.error(rows.problem);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return stats;
}

export function OddsStat({ stats, ctx }: { stats: AdminStats; ctx: OddsContext }) {
  const t = useTranslations('schedules.odds');
  const f = useFormat();
  const p = predictOdds(stats.rows, ctx);
  const confidence = p == null ? null : oddsConfidence(p);
  const checks = [
    { key: 'day', ok: p?.matched.day ?? false, current: null as string | null },
    { key: 'time', ok: p != null, current: null },
    { key: 'direction', ok: p != null, current: null },
    { key: 'demand', ok: p?.matched.demand ?? false, current: ctx.demandBucket },
    { key: 'lead', ok: p?.matched.lead ?? false, current: null },
  ];
  const range = stats.milestone != null ? t('rangeMilestone', { label: stats.milestone }) : t('rangeLast30');

  return (
    <div className="flex items-center gap-1.5" data-testid="admin-odds">
      {p == null ? (
        <span className="text-muted-foreground text-xs">{t('na')}</span>
      ) : (
        <span className="flex w-20 flex-col gap-1">
          <span className={`tabular text-sm leading-none font-bold ${oddsTextClass(p.rate)}`}>
            ~{f.number(p.rate, { maximumFractionDigits: 0 })}%
          </span>
          <span
            className={`h-1 w-full overflow-hidden rounded-full ${oddsTrackClass(p.rate)}`}
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(p.rate)}
            aria-label={t('label')}
          >
            <span className={`block h-full rounded-full ${oddsClass(p.rate)}`} style={{ width: `${p.rate}%` }} />
          </span>
          <span className="text-muted-foreground text-[11px] leading-none whitespace-nowrap">
            {f.number(p.num)}/{f.number(p.den)} · {t(`confidence.${confidence}`)}
          </span>
        </span>
      )}
      <Popover>
        <PopoverTrigger
          className="text-muted-foreground hover:text-foreground rounded-full p-1"
          aria-label={t('label')}
        >
          <Info className="size-3.5" />
        </PopoverTrigger>
        <PopoverContent className="w-64 text-xs">
          <ul className="flex flex-col gap-1">
            {checks.map(c => (
              <li key={c.key} className="flex items-center gap-1.5">
                {c.ok ? (
                  <Check className="text-success size-3" aria-hidden="true" />
                ) : (
                  <X className="text-destructive size-3" aria-hidden="true" />
                )}
                <span className="sr-only">{t(c.ok ? 'matched' : 'unmatched')}</span>
                {t(`check.${c.key}`)}
                {c.current != null ? ` (${t('current', { value: c.current })})` : ''}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-2">{t('totalSamples', { count: f.number(p?.samples ?? 0) })}</p>
          <p className="text-muted-foreground">
            {t('sample', { num: f.number(p?.num ?? 0), den: f.number(p?.den ?? 0) })} · {range}
          </p>
        </PopoverContent>
      </Popover>
    </div>
  );
}
