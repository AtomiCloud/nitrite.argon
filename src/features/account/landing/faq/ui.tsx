import { ExternalLink, Plus } from 'lucide-react';
import Link from 'next/link';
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
      <summary className="focus-visible:outline-ink -ml-1 flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full px-1 text-base font-bold underline decoration-dashed decoration-2 underline-offset-4 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        <span className="bg-card text-card-foreground border-ink flex size-6 items-center justify-center rounded-full border-2">
          <Plus
            className="size-3.5 transition-transform group-open/more:rotate-45 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>
        {t('moreDetail')}
      </summary>
      <div className="mt-1 flex flex-col gap-3 text-base leading-7">{children}</div>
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

/** Small status pill (Full refund, Not charged …). */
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
        'border-ink/70 inline-flex min-h-8 items-center gap-1.5 rounded-full border-2 px-2.5 text-base font-bold',
        CHIP[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** The one icon treatment used across every answer: a sun-tinted rounded tile with an ink outline. */
export function IconTile({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'bg-sun text-sun-foreground border-ink flex size-10 shrink-0 items-center justify-center rounded-xl border-2',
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

/** A stand-alone link as a 44px pill (every FAQ link is one: no tiny inline links on a phone). */
export function FaqLinkButton({
  href,
  external,
  children,
}: {
  href: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  const className =
    'bg-card text-card-foreground border-ink focus-visible:outline-ink shadow-pop-sm inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full border-2 px-4 py-1.5 text-base leading-tight font-bold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

/** The long wording behind "More detail", as short bullets (or numbered steps): one idea per line, none longer than ~3 lines. */
export function DetailList({ items, ordered }: { items: React.ReactNode[]; ordered?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={cn('ml-5 flex flex-col gap-2', ordered ? 'list-decimal' : 'list-disc')}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </Tag>
  );
}
