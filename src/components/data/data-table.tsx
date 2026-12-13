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
 * Responsive list (Mobbin ref: Stripe "Transactions" table on desktop,
 * stacked cards on phones). Server-renderable; pass `rowHref` to make rows
 * links. Sorting/filtering/pagination live in the URL, owned by the page.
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
      <div className="bg-card hidden overflow-x-auto rounded-2xl border shadow-xs md:block">
        <table className="w-full text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="bg-muted/50 text-muted-foreground border-b text-left text-xs font-medium tracking-wide uppercase">
            <tr>
              {columns.map(c => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn('px-4 py-3 font-medium', c.align === 'right' && 'text-right', c.className)}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(row => (
              <tr key={rowKey(row)} className="hover:bg-accent/50 relative">
                {columns.map((c, i) => (
                  <td
                    key={c.key}
                    className={cn('px-4 py-3 align-middle', c.align === 'right' && 'tabular text-right', c.className)}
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

      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map(row => {
          const visible = columns.filter(c => c.mobile !== false);
          const body = (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {visible.map(c => (
                <div key={c.key} className="contents">
                  <dt className="text-muted-foreground">{c.header}</dt>
                  <dd className="min-w-0 text-right break-words">{c.cell(row)}</dd>
                </div>
              ))}
            </dl>
          );
          return (
            <li key={rowKey(row)} className="bg-card rounded-2xl border p-4 shadow-xs">
              {rowHref ? (
                <Link
                  href={rowHref(row)}
                  className="focus-visible:ring-ring block focus-visible:ring-2 focus-visible:outline-none"
                >
                  {body}
                </Link>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
