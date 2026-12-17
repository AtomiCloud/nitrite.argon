import Link from 'next/link';
import { cn } from '@/lib/utils';
import { rowCellClass, type RowArea } from './row-layout';

export type { RowArea };

/**
 * Row-based lists (BunnyBooker's single-column lists, in SnatcherSeal ink).
 *
 * One container per list: a 2px ink edge and the hard `shadow-pop` sit on the
 * CONTAINER only; rows are flat, split by hairlines, with a coral "catch" bar
 * on hover / keyboard focus.
 *
 * Desktop (lg+): the list is one grid on the `cols` template and every row is a subgrid of it, so cells line
 * up in columns under an optional header row (`RowHead`). Cells take the
 * template's columns in DOM order.
 *
 * Phone: a row collapses into a fixed set of areas, so the same markup reads as
 *   [lead] title            [value]
 *   [lead] sub              [value]
 *   [lead] meta
 *   tags (full width: status chips wrap inline)
 *   actions (full width)
 * Each `RowCell` names its phone `area`; `area="none"` hides it on phones
 * (desktop-only detail). Give a cell a `label` to show "Label value" on phones
 * (on desktop the header names the column; the label stays for screen readers).
 */

/** Phone areas / desktop `--row-cols` template: the `row-grid` utility in globals.css. */
const ROW_GRID = 'row-grid';

export function RowList({
  cols,
  head,
  label,
  busy = false,
  footer,
  children,
  className,
  ...rest
}: {
  /**
   * desktop grid-template-columns, shared by the header and every row (subgrid), so `auto`
   * tracks size to the widest row, e.g. "auto minmax(0,1.5fr) minmax(0,1fr) auto". The rows' side padding
   * sits inside the first and last tracks, so make those `auto` (or wide enough for content + 1.25rem).
   */
  cols: string;
  /** optional header row (desktop only) */
  head?: React.ReactNode;
  /** accessible name of the list */
  label?: string;
  /** a new page of results is loading: dim the rows */
  busy?: boolean;
  /**
   * closing bar inside the frame, under the last row: the result count on the left, paging on the right
   * (Stripe's "1–13 of 13 results ‹ ›")
   */
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
} & Omit<React.ComponentProps<'ul'>, 'children' | 'className'>) {
  return (
    <div
      className={cn('row-frame bg-card border-ink shadow-pop overflow-clip rounded-[1.25rem] border-2', className)}
      style={{ '--row-cols': cols } as React.CSSProperties}
    >
      {head}
      <ul
        aria-label={label}
        aria-busy={busy || undefined}
        className={cn('row-span divide-border divide-y transition-opacity', busy && 'opacity-60')}
        {...rest}
      >
        {children}
      </ul>
      {footer ? <ListFooter>{footer}</ListFooter> : null}
    </div>
  );
}

/**
 * The bar that closes a list or table frame: `bg-secondary` under a 2px ink rule, the same as the header row, so the
 * count and the pager sit inside the frame instead of floating below it.
 */
export function ListFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      data-slot="list-footer"
      className={cn(
        'bg-secondary border-ink text-muted-foreground col-span-full flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t-2 px-4 py-2.5 text-sm lg:px-5',
        // nested in a panel the frame is a hairline: so is the rule
        '[.surface_&]:border-border [[data-slot=card]_&]:border-border [.surface_&]:border-t [[data-slot=card]_&]:border-t',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Desktop column labels; hidden on phones (cells carry their own `label` there). */
export function RowHead({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'row-span bg-secondary border-ink text-muted-foreground hidden items-center border-b-2 px-5 py-2.5 text-xs font-bold tracking-[0.08em] uppercase lg:sticky lg:top-16 lg:z-10 lg:grid',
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
        'hover:bg-secondary/60 focus-within:bg-secondary/60 hover:before:opacity-100 has-[[data-row-link]:focus-visible]:before:opacity-100',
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
    <div className={cn(rowCellClass({ area, align, interactive }), className)} {...rest}>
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
