import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * Row-based lists (BunnyBooker's single-column lists, in SnatcherSeal ink).
 *
 * One container per list: a 2px ink edge and the hard `shadow-pop` sit on the
 * CONTAINER only; rows are flat, split by hairlines, with a coral "catch" bar
 * on hover / keyboard focus.
 *
 * Desktop (lg+): every row is a grid on the same `cols` template, so cells line
 * up in columns under an optional header row (`RowHead`). Cells take the
 * template's columns in DOM order.
 *
 * Phone: a row collapses into a fixed set of areas, so the same markup reads as
 *   [lead] title            [value]
 *   [lead] sub              [value]
 *   [lead] meta
 *   [lead] tags
 *   actions (full width)
 * Each `RowCell` names its phone `area`; `area="none"` hides it on phones
 * (desktop-only detail). Give a cell a `label` to show "Label value" on phones
 * (on desktop the header names the column; the label stays for screen readers).
 */

export type RowArea = 'lead' | 'title' | 'sub' | 'meta' | 'tags' | 'value' | 'actions' | 'none';

const AREA: Record<RowArea, string> = {
  lead: 'max-lg:[grid-area:lead] max-lg:mr-3 max-lg:self-start',
  title: 'max-lg:[grid-area:title] max-lg:self-center',
  sub: 'max-lg:[grid-area:sub] max-lg:mt-0.5',
  meta: 'max-lg:[grid-area:meta] max-lg:mt-1',
  tags: 'max-lg:[grid-area:tags] max-lg:mt-2',
  value: 'max-lg:[grid-area:value] max-lg:ml-3 max-lg:self-start max-lg:text-right',
  actions: 'max-lg:[grid-area:actions] max-lg:mt-3',
  none: 'max-lg:hidden',
};

/** Phone areas / desktop `--row-cols` template: the `row-grid` utility in globals.css. */
const ROW_GRID = 'row-grid';

export function RowList({
  cols,
  head,
  label,
  busy = false,
  children,
  className,
  ...rest
}: {
  /**
   * desktop grid-template-columns. Every row is its own grid, so use fixed or fr tracks only
   * (`auto` would size per row and the columns would not line up), e.g. "7rem minmax(0,1.5fr) minmax(0,1fr) 10rem"
   */
  cols: string;
  /** optional header row (desktop only) */
  head?: React.ReactNode;
  /** accessible name of the list */
  label?: string;
  /** a new page of results is loading: dim the rows */
  busy?: boolean;
  children: React.ReactNode;
  className?: string;
} & Omit<React.ComponentProps<'ul'>, 'children' | 'className'>) {
  return (
    <div
      className={cn('bg-card border-ink shadow-pop overflow-hidden rounded-[1.25rem] border-2', className)}
      style={{ '--row-cols': cols } as React.CSSProperties}
    >
      {head}
      <ul
        aria-label={label}
        aria-busy={busy || undefined}
        className={cn('divide-border flex flex-col divide-y transition-opacity', busy && 'opacity-60')}
        {...rest}
      >
        {children}
      </ul>
    </div>
  );
}

/** Desktop column labels; hidden on phones (cells carry their own `label` there). */
export function RowHead({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'bg-secondary border-ink text-muted-foreground hidden grid-cols-[var(--row-cols)] items-center gap-x-5 border-b-2 px-5 py-2.5 text-[11px] font-bold tracking-[0.12em] uppercase lg:grid',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function RowHeadCell({
  children,
  align = 'start',
  className,
}: {
  children?: React.ReactNode;
  align?: 'start' | 'end';
  className?: string;
}) {
  return <span className={cn('min-w-0 truncate', align === 'end' && 'text-right', className)}>{children}</span>;
}

/** One row. `muted` greys out a finished/cancelled item; extra props (data-testid…) land on the <li>. */
export function RowItem({
  children,
  muted = false,
  className,
  ...rest
}: { children: React.ReactNode; muted?: boolean; className?: string } & Omit<
  React.ComponentProps<'li'>,
  'children' | 'className'
>) {
  return (
    <li
      data-muted={muted || undefined}
      className={cn(
        ROW_GRID,
        'group/row relative px-4 py-3.5 transition-colors lg:px-5 lg:py-3',
        // the catch bar + tint on hover and keyboard focus
        'before:bg-catch before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:opacity-0 before:transition-opacity',
        'hover:bg-secondary/55 focus-within:bg-secondary/55 hover:before:opacity-100 has-[[data-row-link]:focus-visible]:before:opacity-100',
        'has-[[data-row-link]:focus-visible]:ring-ring has-[[data-row-link]:focus-visible]:ring-2 has-[[data-row-link]:focus-visible]:ring-inset',
        muted && 'text-muted-foreground',
        className,
      )}
      {...rest}
    >
      {children}
    </li>
  );
}

export function RowCell({
  area,
  label,
  align = 'start',
  interactive = false,
  children,
  className,
  ...rest
}: {
  /** where this cell sits on a phone */
  area: RowArea;
  /** column name: visible before the value on phones, screen-reader only on desktop */
  label?: React.ReactNode;
  align?: 'start' | 'end';
  /** holds its own buttons/links: sits above the row's stretched link */
  interactive?: boolean;
  children?: React.ReactNode;
  className?: string;
} & Omit<React.ComponentProps<'div'>, 'children' | 'className'>) {
  return (
    <div
      className={cn(
        'min-w-0',
        AREA[area],
        align === 'end' && 'tabular lg:justify-self-end lg:text-right',
        area === 'actions' &&
          'flex flex-wrap items-center gap-2 lg:justify-end max-lg:[&>*]:min-h-11 max-lg:[&>*]:flex-1',
        interactive && 'relative z-[1]',
        className,
      )}
      {...rest}
    >
      {label ? (
        <span className="text-muted-foreground text-xs font-semibold lg:sr-only">
          {label}
          <span className="lg:hidden">&nbsp;</span>
        </span>
      ) : null}
      {children}
    </div>
  );
}

/** The row's main link: stretched over the whole row so the row is one big target. */
export function RowLink({
  href,
  children,
  className,
  ...rest
}: { href: string; children: React.ReactNode; className?: string } & Omit<
  React.ComponentProps<typeof Link>,
  'href' | 'children' | 'className'
>) {
  return (
    <Link
      href={href}
      data-row-link=""
      className={cn(
        'min-w-0 after:absolute after:inset-0 after:content-[""] hover:underline focus-visible:outline-none',
        className,
      )}
      {...rest}
    >
      {children}
    </Link>
  );
}
