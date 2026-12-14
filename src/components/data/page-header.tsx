import { cn } from '@/lib/utils';

/**
 * Title row for list/detail pages: a big display title (left-aligned, real
 * hierarchy), optional eyebrow + description, actions on the right (wrap on phones).
 */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** small label above the title, e.g. the section name */
  eyebrow?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="flex min-w-0 flex-col gap-1.5">
        {eyebrow ? (
          <p className="text-catch-deep dark:text-catch text-xs font-bold tracking-[0.14em] uppercase">{eyebrow}</p>
        ) : null}
        <h1 className="text-3xl leading-[1.05] font-extrabold text-balance md:text-[2.75rem]">{title}</h1>
        {description ? <p className="text-muted-foreground max-w-prose text-[15px]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Standard page container width + gutters. `wide` for admin tables. Fades up on navigation. */
export function PageContainer({
  children,
  wide = false,
  className,
}: {
  children: React.ReactNode;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'page-enter mx-auto flex w-full flex-col gap-7 px-4 py-7 md:py-12',
        wide ? 'max-w-7xl' : 'max-w-6xl',
        className,
      )}
    >
      {children}
    </div>
  );
}
