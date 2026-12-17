import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { cn } from '@/lib/utils';

export type T = (key: string, values?: Record<string, string | number>) => string;

/** The FAQ's translator: everything lives under `landing.faq`. */
export async function faqT(): Promise<T> {
  return (await getTranslations('landing.faq')) as unknown as T;
}

/**
 * A visual sits on the warm band as a paper card: ink outline, a hard offset shadow (the brand's
 * "ticket on a desk" look, same as the timetable card before it).
 */
export const panel = 'bg-card text-card-foreground border-ink rounded-2xl border-2 shadow-pop-sm';

/** The one-line answer: first thing under every question. */
export function FaqLead({ children }: { children: React.ReactNode }) {
  return (
    <p
      data-testid="faq-lead"
      className="font-display text-xl leading-snug font-extrabold text-balance md:text-[1.375rem]"
    >
      {children}
    </p>
  );
}

/** Long wording stays one tap away in a native disclosure instead of being deleted. */
export async function MoreDetail({ children }: { children: React.ReactNode }) {
  const t = await faqT();
  return (
    <details className="group/more">
      <summary className="focus-visible:outline-ink -ml-1 flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full px-1 text-sm font-bold underline decoration-dashed decoration-2 underline-offset-4 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        <span className="bg-card text-card-foreground border-ink flex size-6 items-center justify-center rounded-full border-2">
          <Plus
            className="size-3.5 transition-transform group-open/more:rotate-45 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>
        {t('moreDetail')}
      </summary>
      <div className="mt-1 flex flex-col gap-3 text-[15px] leading-7">{children}</div>
    </details>
  );
}

const CHIP = {
  success: 'bg-success-soft text-success-soft-foreground',
  warning: 'bg-warning-soft text-warning-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
  info: 'bg-info-soft text-info-soft-foreground',
  plain: 'bg-secondary text-secondary-foreground',
} as const;

/** Small status pill (Purchased / Pending / Full refund …). */
export function Chip({
  tone,
  children,
  className,
}: {
  tone: keyof typeof CHIP;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'border-ink/70 inline-flex min-h-7 items-center gap-1.5 rounded-full border-2 px-2.5 text-sm font-bold',
        CHIP[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Numbered ink disc used by the step flows. */
export function StepDisc({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'bg-catch text-catch-foreground border-ink font-display flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-extrabold',
        className,
      )}
    >
      {children}
    </span>
  );
}
