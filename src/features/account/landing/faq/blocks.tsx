import type { BookingStatus } from '@/features/trips/status';
import { cn } from '@/lib/utils';
import { FaqStatus } from './status-chip';
import { StepDisc } from './ui';

/**
 * The FAQ's three building blocks. Each sits straight on the warm band: no card, no box inside the answer, no table,
 * no second toggle (docs/faq-structure.md). Phone and desktop show the same single column.
 */

/** A small heading inside an answer ("Before we buy your ticket", "The usual path" …). */
export function AnswerHeading({ children }: { children: React.ReactNode }) {
  return <h4 className="font-display text-lg leading-tight font-extrabold">{children}</h4>;
}

/** Numbered steps with a dashed line from one disc to the next: an order of things, read top to bottom. */
export function Steps({
  label,
  items,
  className,
}: {
  label?: string;
  items: { title?: React.ReactNode; lines?: React.ReactNode[] }[];
  className?: string;
}) {
  return (
    <ol aria-label={label} data-testid="faq-steps" className={cn('flex flex-col', className)}>
      {items.map((s, i) => (
        <li
          key={i}
          className={cn(
            'relative flex gap-4 pb-5 last:pb-0',
            i < items.length - 1 &&
              "before:border-ink/40 before:absolute before:top-10 before:bottom-1 before:left-[17px] before:border-l-2 before:border-dashed before:content-['']",
          )}
        >
          <StepDisc>{i + 1}</StepDisc>
          <div className="flex min-w-0 flex-col gap-0.5 pt-1">
            {s.title ? <p className="font-display text-lg leading-tight font-extrabold">{s.title}</p> : null}
            {(s.lines ?? []).map((line, k) => (
              <p key={k} className="text-base leading-snug">
                {line}
              </p>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

export type StatusRow = {
  key: string;
  statuses: readonly BookingStatus[];
  /** the short result ("Not charged", "Part refund" …): bold words, not another pill next to the status chip */
  outcome?: string;
  lines: React.ReactNode[];
};

/**
 * "By status" rows: the app's own status chip(s) first, then the short result in bold, then one idea per line. A thick
 * left rule ties a row together instead of a box around it.
 */
export function StatusRows({ label, rows }: { label: string; rows: StatusRow[] }) {
  return (
    <ul aria-label={label} className="flex flex-col gap-5">
      {rows.map(r => (
        <li
          key={r.key}
          data-testid="status-row"
          data-statuses={r.statuses.join(' ')}
          className="border-ink/25 flex flex-col items-start gap-1.5 border-l-4 pl-4"
        >
          <span className="flex flex-wrap gap-1.5">
            {r.statuses.map(s => (
              <FaqStatus key={s} status={s} />
            ))}
          </span>
          {r.outcome ? (
            <p data-testid="status-outcome" className="font-display text-lg leading-tight font-extrabold">
              {r.outcome}
            </p>
          ) : null}
          {r.lines.map((line, i) => (
            <p key={i} className="text-base leading-snug">
              {line}
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** "Term → meaning": a word, a name or a status, then its short lines. A real <dl>. */
export function TermList({
  label,
  items,
}: {
  label?: string;
  items: { key: string; term: React.ReactNode; lines: React.ReactNode[] }[];
}) {
  return (
    <dl aria-label={label} className="flex flex-col gap-4">
      {items.map(i => (
        <div key={i.key} data-testid="term-row" className="flex flex-col gap-0.5">
          <dt className="font-display text-base leading-snug font-extrabold">{i.term}</dt>
          {i.lines.map((line, k) => (
            <dd key={k} className="text-base leading-snug">
              {line}
            </dd>
          ))}
        </div>
      ))}
    </dl>
  );
}
