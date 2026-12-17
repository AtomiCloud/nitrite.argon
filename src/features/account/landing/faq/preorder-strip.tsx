import { ArrowRight, Infinity as InfinityIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { faqT, panel } from './ui';

/** Pre-orders: from today, any date, no limit. An open-ended strip rather than a sentence. */
export async function PreorderStrip() {
  const t = await faqT();
  return (
    <figure role="img" aria-label={t('bb.q6.alt')} className={cn(panel, 'flex flex-col gap-3 p-4')}>
      <div className="flex items-center gap-2" aria-hidden="true">
        <span className="bg-catch text-catch-foreground border-ink font-display inline-flex min-h-9 items-center rounded-full border-2 px-3.5 text-sm font-extrabold">
          {t('bb.q6.today')}
        </span>
        <span className="relative flex h-9 min-w-0 flex-1 items-center">
          <span className="border-ink/50 w-full border-t-[3px] border-dashed" />
          <ArrowRight className="text-ink absolute -right-1 size-5 bg-[var(--card)]" strokeWidth={3} />
        </span>
        <span className="bg-block text-block-foreground border-ink font-display inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-extrabold">
          <InfinityIcon className="size-4" strokeWidth={3} />
          {t('bb.q6.end')}
        </span>
      </div>
      <figcaption aria-hidden="true" className="text-center text-sm font-semibold">
        {t('bb.q6.span')}
      </figcaption>
    </figure>
  );
}
