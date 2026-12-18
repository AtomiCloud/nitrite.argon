import { Check } from 'lucide-react';
import { FaqTable } from './faq-table';
import { JOURNEY_MIN } from './ride-model';
import { Chip, faqT } from './ui';

/** Train vs other modes: the two things the answer compares (traffic, customs), then the 30-minute payoff. */
export async function TrainCompare() {
  const t = await faqT();
  const yes = (text: string) => (
    <Chip tone="success">
      <Check className="size-4 shrink-0" aria-hidden="true" />
      <span className="text-left">{text}</span>
    </Chip>
  );
  return (
    <div className="flex flex-col gap-3">
      <FaqTable
        caption={t('ktmb.q4.table.caption')}
        corner={t('ktmb.q4.table.corner')}
        columns={[t('ktmb.q4.table.train'), t('ktmb.q4.table.other')]}
        rows={[
          {
            head: t('ktmb.q4.table.trafficRow'),
            cells: [yes(t('ktmb.q4.table.trafficTrain')), <span key="o">{t('ktmb.q4.table.trafficOther')}</span>],
          },
          {
            head: t('ktmb.q4.table.customsRow'),
            cells: [yes(t('ktmb.q4.table.customsTrain')), <span key="o">{t('ktmb.q4.table.customsOther')}</span>],
          },
        ]}
      />
      <p className="bg-card/70 text-card-foreground border-ink/40 flex items-center gap-3 rounded-xl border-2 border-dashed px-3.5 py-3 text-base leading-snug font-semibold max-sm:flex-col max-sm:items-start">
        <span className="bg-catch text-catch-foreground border-ink font-display shrink-0 rounded-lg border-2 px-2.5 py-1 text-lg font-extrabold">
          {t('ktmb.journeyMinutes', { n: JOURNEY_MIN })}
        </span>
        {t('ktmb.q4.quick', { n: JOURNEY_MIN })}
      </p>
    </div>
  );
}
