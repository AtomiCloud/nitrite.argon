import { timetable } from '../timetable';
import { faqT, panel } from './ui';
import { cn } from '@/lib/utils';

/** The departures, one row per time slot, both directions side by side (BunnyBooker's table): two short columns, no sideways scroll. */
export async function TimetableTable() {
  const t = await faqT();
  return (
    <div className={cn(panel, 'overflow-hidden')}>
      <table className="tabular w-full text-center text-[15px]">
        <caption className="bg-secondary border-ink/20 border-b-2 px-3 py-3 text-sm font-bold">
          {t('ktmb.q2.caption')}
        </caption>
        <thead>
          <tr className="bg-secondary/60">
            <th scope="col" className="w-1/2 px-3 py-2.5 font-bold">
              {t('ktmb.q2.sgToJb')}
            </th>
            <th scope="col" className="w-1/2 px-3 py-2.5 font-bold">
              {t('ktmb.q2.jbToSg')}
            </th>
          </tr>
        </thead>
        <tbody>
          {timetable.map((r, i) => (
            <tr key={i} className="even:bg-secondary/40 border-t">
              <td className="px-3 py-2">{r.w2j || '—'}</td>
              <td className="px-3 py-2">{r.j2w || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
