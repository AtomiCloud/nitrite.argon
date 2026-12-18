import { getLocale } from 'next-intl/server';
import { cn } from '@/lib/utils';
import { axisHours, dayRails, railPercent, type DirectionRail } from './departures';
import { clock } from './ride-model';
import { faqT, panel } from './ui';

/**
 * The whole day's timeslots as two ticks-on-a-line rails (SG to JB, JB to SG) on one shared time
 * axis. Counts and first/last times are computed from timetable.ts; the full table sits right below.
 */
export async function DayRails() {
  const [t, locale] = await Promise.all([faqT(), getLocale()]);
  const rails = dayRails();
  const dirs: { key: 'sgToJb' | 'jbToSg'; rail: DirectionRail; tick: string }[] = [
    { key: 'sgToJb', rail: rails.sgToJb, tick: 'bg-catch' },
    { key: 'jbToSg', rail: rails.jbToSg, tick: 'bg-primary' },
  ];
  const hourLabel = (m: number) =>
    new Intl.DateTimeFormat(locale, { hour: 'numeric', hour12: true, timeZone: 'UTC' }).format(
      Date.UTC(2000, 0, 1, 0, m),
    );
  const hours = axisHours(rails.from, rails.to);
  const label = (key: 'sgToJb' | 'jbToSg') => t(`ktmb.q2.${key}`);
  const alt = dirs
    .map(d =>
      t('ktmb.q2.railAlt', {
        direction: label(d.key),
        count: d.rail.count,
        first: clock(d.rail.first, locale),
        last: clock(d.rail.last, locale),
      }),
    )
    .join(' ');
  return (
    <figure role="img" aria-label={alt} className={cn(panel, 'flex flex-col gap-4 p-4')}>
      <figcaption aria-hidden="true" className="text-muted-foreground text-base font-semibold">
        {t('ktmb.q2.railLabel')}
      </figcaption>
      {dirs.map(d => (
        <div key={d.key} aria-hidden="true" className="flex flex-col gap-1.5">
          <p className="font-display flex flex-wrap items-baseline justify-between gap-x-3 text-base font-extrabold">
            <span>{label(d.key)}</span>
            <span className="text-base font-bold">{t('ktmb.q2.count', { count: d.rail.count })}</span>
          </p>
          <div className="bg-secondary border-ink/40 relative h-9 rounded-lg border-2">
            {hours.map(h => (
              <span
                key={h}
                className="border-ink/20 absolute inset-y-0 border-l-2 border-dashed"
                style={{ left: `${railPercent(h, rails.from, rails.to)}%` }}
              />
            ))}
            {d.rail.minutes.map(m => (
              <span
                key={m}
                className={cn('absolute inset-y-1 w-[3px] -translate-x-1/2 rounded-full', d.tick)}
                style={{ left: `${railPercent(m, rails.from, rails.to)}%` }}
              />
            ))}
          </div>
          <p className="text-base">
            {t('ktmb.q2.range', { first: clock(d.rail.first, locale), last: clock(d.rail.last, locale) })}
          </p>
        </div>
      ))}
      <div aria-hidden="true" className="relative -mt-1 h-5">
        {hours.map(h => (
          <span
            data-chart-tick
            key={h}
            // the label at the very end hangs left of its tick so it never spills out of the card
            className={cn(
              'tabular text-muted-foreground absolute text-sm whitespace-nowrap',
              h === rails.to ? '-translate-x-full' : '-translate-x-1/2',
            )}
            style={{ left: `${railPercent(h, rails.from, rails.to)}%` }}
          >
            {hourLabel(h)}
          </span>
        ))}
      </div>
    </figure>
  );
}
