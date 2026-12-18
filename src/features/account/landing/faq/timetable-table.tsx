import { getLocale } from 'next-intl/server';
import { cn } from '@/lib/utils';
import { dayRails } from './departures';
import { clock } from './ride-model';
import { faqT, panel } from './ui';

/**
 * The departures as a real table, one ROW per direction (the direction is the row header) with the
 * exact times in a list inside the cell. On phones the two rows stack, the times flow in three
 * columns. Times use the same locale clock as the chart above it.
 */
export async function TimetableTable() {
  const [t, locale] = await Promise.all([faqT(), getLocale()]);
  const rails = dayRails();
  const dirs = [
    { key: 'sgToJb', rail: rails.sgToJb },
    { key: 'jbToSg', rail: rails.jbToSg },
  ] as const;
  return (
    <div className={cn(panel, 'overflow-hidden')}>
      <table role="table" className="tabular w-full text-left text-base max-sm:block">
        <caption className="bg-secondary border-ink/20 border-b-2 px-4 py-3 text-left text-base font-bold max-sm:block">
          {t('ktmb.q2.caption')}
        </caption>
        <thead role="rowgroup" className="max-sm:sr-only">
          <tr role="row" className="border-ink/20 border-b-2">
            <th
              role="columnheader"
              scope="col"
              className="text-muted-foreground w-36 px-4 py-3 text-base font-semibold"
            >
              {t('ktmb.q2.corner')}
            </th>
            <th role="columnheader" scope="col" className="px-4 py-3 text-base font-bold">
              {t('ktmb.q2.times')}
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-sm:block">
          {dirs.map(d => (
            <tr
              key={d.key}
              role="row"
              className="border-ink/15 border-b-2 border-dashed last:border-b-0 max-sm:flex max-sm:flex-col max-sm:gap-2.5 max-sm:px-4 max-sm:py-3.5"
            >
              <th
                role="rowheader"
                scope="row"
                className="font-display px-4 py-3.5 align-top text-base font-extrabold max-sm:p-0"
              >
                {t(`ktmb.q2.${d.key}`)}
                <span className="block text-base font-bold opacity-75">
                  {t('ktmb.q2.count', { count: d.rail.count })}
                </span>
              </th>
              <td role="cell" className="px-4 py-3.5 align-top max-sm:p-0">
                <ul
                  data-testid={`times-${d.key}`}
                  className="grid grid-cols-3 gap-x-3 gap-y-1.5 sm:grid-cols-4 md:grid-cols-6"
                >
                  {d.rail.minutes.map(m => (
                    <li key={m} className="whitespace-nowrap">
                      {clock(m, locale)}
                    </li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
