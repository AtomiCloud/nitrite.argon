import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  className?: string;
  /** shown in the phone card layout? (default true) */
  mobile?: boolean;
  align?: 'left' | 'right';
}

/**
 * Responsive table in the same ink-edged frame as <RowList> (BunnyBooker's
 * transactions / users tables). Desktop: a real <table> with a header row.
 * Phones: the same list as stacked rows (first column as the title, the rest
 * as label/value lines) inside one frame. Server-renderable; pass `rowHref`
 * to make rows links. Sorting/filtering/pagination live in the URL, owned by the page.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  rowHref,
  caption,
  empty,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string;
  caption?: string;
  empty?: React.ReactNode;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <>
      <div className="bg-card border-ink shadow-pop hidden overflow-x-auto rounded-[1.25rem] border-2 md:block">
        <table className="w-full text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="bg-secondary border-ink text-muted-foreground border-b-2 text-left text-[11px] font-bold tracking-[0.12em] uppercase">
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
                className="group/row hover:bg-secondary/55 focus-within:bg-secondary/55 relative transition-colors"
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

      <ul
        aria-label={caption}
        className="bg-card border-ink shadow-pop divide-border flex flex-col divide-y overflow-hidden rounded-[1.25rem] border-2 md:hidden"
      >
        {rows.map(row => {
          const [first, ...rest] = columns.filter(c => c.mobile !== false);
          const body = (
            <>
              {first ? <div className="min-w-0 font-semibold break-words">{first.cell(row)}</div> : null}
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
            </>
          );
          return (
            <li key={rowKey(row)} className="relative">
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
    </>
  );
}
