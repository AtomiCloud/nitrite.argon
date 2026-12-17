import { getLocale } from 'next-intl/server';
import { cn } from '@/lib/utils';
import { clock, GATE_CLOSE_MIN, QUEUE_LEAD_MIN, rideTimeline } from './ride-model';
import { faqT, panel } from './ui';

/**
 * The worked example from the long answer (the 9.45 train): queue, gates close + customs, depart,
 * arrive. Times are computed from ride-model.ts, so they follow the same numbers as the lead.
 */
export async function RideTimeline() {
  const [t, locale] = await Promise.all([faqT(), getLocale()]);
  const r = rideTimeline();
  const at = (m: number) => clock(m, locale);
  const stops = [
    {
      time: at(r.queueBy),
      title: t('ktmb.q1.timeline.queue'),
      body: t('ktmb.q1.timeline.queueBody', { n: QUEUE_LEAD_MIN }),
    },
    {
      time: at(r.gatesClose),
      title: t('ktmb.q1.timeline.gates'),
      body: t('ktmb.q1.timeline.gatesBody', { n: GATE_CLOSE_MIN.sgToJb }),
    },
    {
      time: at(r.gatesClose),
      until: at(r.departs),
      title: t('ktmb.q1.timeline.customs'),
      body: t('ktmb.q1.timeline.customsBody'),
    },
    { time: at(r.departs), title: t('ktmb.q1.timeline.departs'), body: '' },
    { time: at(r.arrives), title: t('ktmb.q1.timeline.arrives'), body: t('ktmb.q1.timeline.arrivesBody') },
  ];
  return (
    <figure className={cn(panel, 'p-4 md:p-5')}>
      <figcaption className="text-muted-foreground mb-4 text-base font-semibold">
        {t('ktmb.q1.timeline.label')}
      </figcaption>
      <ol className="flex flex-col">
        {stops.map((s, i) => (
          <li
            key={i}
            className="relative grid grid-cols-[5.25rem_1.5rem_minmax(0,1fr)] gap-x-3 pb-5 last:pb-0 md:grid-cols-[8rem_1.5rem_minmax(0,1fr)]"
          >
            <p className="font-display tabular pt-px text-right text-base leading-6 font-extrabold">
              {s.time}
              {s.until ? (
                <span className="block text-base leading-5 font-bold opacity-75" data-testid="timeline-until">
                  → {s.until}
                </span>
              ) : null}
            </p>
            <span aria-hidden="true" className="relative flex justify-center">
              <span
                className={cn(
                  'border-ink relative z-10 mt-1 size-4 rounded-full border-2',
                  i === 0 || i === stops.length - 1 ? 'bg-catch' : 'bg-card',
                )}
              />
              {i < stops.length - 1 ? (
                <span className="border-ink/40 absolute top-5 -bottom-5 left-1/2 border-l-2 border-dashed" />
              ) : null}
            </span>
            <div className="flex flex-col">
              <p className="font-display text-base leading-6 font-extrabold">{s.title}</p>
              {s.body ? <p className="text-base leading-snug">{s.body}</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </figure>
  );
}
