import { cn } from '@/lib/utils';
import { Painting, type ObjectName } from './illustrations';
import { StepDisc } from './ui';

/** A short heading within a disclosure. */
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

/** "Term → meaning": a word, a name or a status, then its short lines. A real <dl>. */
export function TermList({
  columns = false,
  label,
  items,
}: {
  label?: string;
  columns?: boolean;
  items: { key: string; painting?: ObjectName; term: React.ReactNode; lines: React.ReactNode[] }[];
}) {
  return (
    <dl aria-label={label} className={cn('grid gap-4', columns && 'lg:grid-cols-2 lg:gap-x-8')}>
      {items.map(i => (
        <div key={i.key} data-testid="term-row" className={cn('relative flex flex-col gap-0.5', i.painting && 'pl-14')}>
          <dt className="font-display text-base leading-snug font-extrabold">
            {i.painting && <Painting name={i.painting} className="absolute top-0 left-0 size-11" />}
            {i.term}
          </dt>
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
