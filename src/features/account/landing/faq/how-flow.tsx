import { PackageX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { faqT, IconTile, panel, StepDisc } from './ui';

/**
 * "How does it work": four steps, the same four facts as the long answer (order, AI predicts,
 * a matching timeslot is refunded/re-released on KTMB, we book it). A row on wide screens,
 * a vertical stepper on phones; the numbered <ol> is itself the text alternative.
 */
export async function HowFlow() {
  const t = await faqT();
  const steps = [1, 2, 3, 4].map(n => ({ title: t(`bb.q1.flow.s${n}Title`), body: t(`bb.q1.flow.s${n}Body`) }));
  return (
    <div className="flex flex-col gap-3">
      <ol aria-label={t('bb.q1.flow.label')} className={cn(panel, 'grid gap-0 p-4 md:grid-cols-4 md:gap-3 md:p-5')}>
        {steps.map((s, i) => (
          <li
            key={i}
            className={cn(
              'relative flex gap-4 pb-5 last:pb-0 md:flex-col md:gap-3 md:pb-0',
              // phone: dashed line down to the next disc; wide: dashed line across to the next disc
              i < steps.length - 1 &&
                "before:border-ink/40 before:absolute before:top-10 before:bottom-1 before:left-[17px] before:border-l-2 before:border-dashed before:content-[''] md:before:top-[17px] md:before:right-[-0.75rem] md:before:bottom-auto md:before:left-[2.75rem] md:before:border-t-2 md:before:border-l-0",
            )}
          >
            <StepDisc>{i + 1}</StepDisc>
            <div className="flex flex-col gap-0.5">
              <p className="font-display text-lg leading-tight font-extrabold">{s.title}</p>
              <p className="text-base leading-snug">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="bg-card/70 text-card-foreground border-ink/40 flex items-center gap-3 rounded-xl border-2 border-dashed px-3.5 py-3 text-base leading-snug font-semibold">
        <IconTile className="size-9">
          <PackageX className="size-5" aria-hidden="true" />
        </IconTile>
        {t('bb.q1.flow.stock')}
      </p>
    </div>
  );
}
