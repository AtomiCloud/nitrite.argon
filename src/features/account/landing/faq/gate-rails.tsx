import { TrainFront } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GATE_CLOSE_MIN, gateMarkerPercent } from './ride-model';
import { faqT, panel } from './ui';

/**
 * Two countdown rails that end at the train. The marker is where the gates close, drawn to scale:
 * 10 minutes sits half as far from the train as 20. The text rows reuse the long answer's own wording;
 * the legend sits in its own padded row under each rail (never on the card edge), first label left, last right.
 */
export async function GateRails() {
  const t = await faqT();
  const rows = [
    { key: 'sgToJohor', minutes: GATE_CLOSE_MIN.sgToJb, text: t('ktmb.twentyMinutes') },
    { key: 'johorToSg', minutes: GATE_CLOSE_MIN.jbToSg, text: t('ktmb.tenMinutes') },
  ] as const;
  return (
    <ul className={cn(panel, 'flex flex-col gap-5 p-4')}>
      {rows.map(r => {
        const at = gateMarkerPercent(r.minutes);
        return (
          <li key={r.key} className="flex flex-col gap-2">
            <p className="text-base leading-snug">
              <b className="font-bold">{t(`ktmb.q3.${r.key}`)}</b> {r.text} {t('ktmb.q3.beforeDeparture')}
            </p>
            <div aria-hidden="true" data-testid="gate-track" className="relative mr-4 ml-3 h-9">
              <span className="border-ink/40 absolute inset-x-0 top-4 border-t-[3px] border-dashed" />
              <span
                className="bg-danger-soft border-ink/60 absolute top-2.5 right-0 h-3 rounded-r-full border-2 border-l-0"
                style={{ left: `${at}%` }}
              />
              <span
                className="bg-catch border-ink absolute top-2 size-6 -translate-x-1/2 rounded-full border-2"
                style={{ left: `${at}%` }}
              />
              <span className="bg-block text-block-foreground border-ink absolute top-0 right-0 flex size-9 translate-x-1/2 items-center justify-center rounded-lg border-2">
                <TrainFront className="size-5" />
              </span>
            </div>
            <div
              aria-hidden="true"
              data-testid="gate-legend"
              className="text-muted-foreground flex items-start justify-between gap-3 px-1 text-base font-semibold"
            >
              <span className="flex items-center gap-1.5 text-left">
                <span className="bg-catch border-ink size-3 shrink-0 rounded-full border-2" />
                {t('ktmb.q3.rail.gate')}
              </span>
              <span className="text-right">{t('ktmb.q3.rail.departure')}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
