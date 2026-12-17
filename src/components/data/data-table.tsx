import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { ListFooter } from './row-list';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  className?: string;
  /**
   * phone layout: true (default) = a "label  value" line; false = hidden;
   * 'footer' = no label, on one closing line with the other footer cells (toggles, row actions)
   */
  mobile?: boolean | 'footer';
  align?: 'left' | 'right';
}

/**
 * Responsive table in the same ink-edged frame as <RowList> (BunnyBooker's
 * transactions / users tables). Desktop: a real <table> with a header row.
 * Phones: the same list as stacked rows (first column as the title, the rest
 * as label/value lines) inside one frame. Server-renderable; pass `rowHref`
 * to make rows links. Sorting/filtering/pagination live in the URL, owned by the page.
 */
/**
 * The list frame: 2px ink edge + hard shadow. Nested inside a panel (surface / card) it
 * drops to a hairline with no shadow, so the page never shows a frame inside a frame.
 */
const FRAME =
  'bg-card border-ink shadow-pop rounded-[1.25rem] border-2 [.surface_&]:border-border [.surface_&]:rounded-xl [.surface_&]:border [.surface_&]:shadow-none [[data-slot=card]_&]:border-border [[data-slot=card]_&]:rounded-xl [[data-slot=card]_&]:border [[data-slot=card]_&]:shadow-none';

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  rowHref,
  caption,
  empty,
  footer,
  stickyHead = false,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string;
  caption?: string;
  empty?: React.ReactNode;
  /**
   * closing bar inside the frame, under the last row: the result count on the left, paging on the right
   * (Stripe's "1–13 of 13 results ‹ ›"). Shown on desktop and phone.
   */
  footer?: React.ReactNode;
  /**
   * desktop: keep the column names under the app header (top-16) while a long table scrolls. The table then
   * clips instead of scrolling sideways, so use it for tables that fit (users, long lists).
   */
  stickyHead?: boolean;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    // one frame for both layouts, so the footer (and its test ids) exist once; overflow-clip rounds the corners
    // without becoming a scroll container, which keeps a sticky <thead> stuck to the page
    <div className={cn(FRAME, 'overflow-clip')}>
      <div className={cn('hidden md:block', stickyHead ? 'overflow-x-clip' : 'overflow-x-auto')}>
        <table className="w-full text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead
            className={cn(
              'bg-secondary border-ink text-muted-foreground border-b-2 text-left text-[11px] font-bold tracking-[0.12em] uppercase',
              // a sticky <thead> needs the cells painted: the row's border-bottom does not travel with it
              stickyHead && 'sticky top-16 z-10 shadow-[inset_0_-2px_0_0_var(--ink)]',
            )}
          >
            <tr>
              {columns.map(c => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    'px-4 py-2.5 font-bold first:pl-5 last:pr-5',
                    c.align === 'right' && 'text-right',
                    c.className,
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {rows.map(row => (
              <tr
                key={rowKey(row)}
                className="group/row hover:bg-secondary/60 focus-within:bg-secondary/60 relative transition-colors"
              >
                {columns.map((c, i) => (
                  <td
                    key={c.key}
                    className={cn(
                      'px-4 py-3 align-middle first:pl-5 last:pr-5',
                      // the catch bar on hover / keyboard focus, as in <RowList>
                      i === 0 &&
                        'group-focus-within/row:shadow-[inset_3px_0_0_var(--catch)] group-hover/row:shadow-[inset_3px_0_0_var(--catch)]',
                      c.align === 'right' && 'tabular text-right',
                      c.className,
                    )}
                  >
                    {i === 0 && rowHref ? (
                      <Link
                        href={rowHref(row)}
                        className="after:absolute after:inset-0 focus-visible:underline focus-visible:outline-none"
                      >
                        {c.cell(row)}
                      </Link>
                    ) : (
                      c.cell(row)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={caption} className="divide-border flex flex-col divide-y md:hidden">
        {rows.map(row => {
          const [first, ...rest] = columns.filter(c => c.mobile !== false && c.mobile !== 'footer');
          const footer = columns.filter(c => c.mobile === 'footer');
          const body = (
            <>
              {first ? (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 font-semibold break-words">{first.cell(row)}</div>
                  {rowHref ? (
                    <ChevronRight
                      className="text-muted-foreground mt-0.5 size-5 shrink-0 transition-transform group-active/row:translate-x-0.5"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              ) : null}
              {rest.length > 0 ? (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  {rest.map(c => (
                    <div key={c.key} className="contents">
                      <dt className="text-muted-foreground text-xs font-semibold">{c.header}</dt>
                      <dd className="min-w-0 text-right break-words">{c.cell(row)}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {footer.length > 0 ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  {footer.map(c => (
                    <div key={c.key} className="min-w-0 last:ml-auto">
                      {c.cell(row)}
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          );
          return (
            <li key={rowKey(row)} className="group/row relative">
              {rowHref ? (
                <Link
                  href={rowHref(row)}
                  className="active:bg-secondary/55 focus-visible:ring-ring block px-4 py-3.5 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                >
                  {body}
                </Link>
              ) : (
                <div className="px-4 py-3.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {footer ? <ListFooter>{footer}</ListFooter> : null}
    </div>
  );
}
