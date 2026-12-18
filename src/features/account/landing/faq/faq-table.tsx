import { cn } from '@/lib/utils';
import { panel } from './ui';

export type FaqTableRow = { key?: string; head: React.ReactNode; cells: React.ReactNode[] };

/**
 * A real <table> on wide screens. On phones every row becomes a small card (row title, then one
 * "label  value" line per column), so nothing ever scrolls sideways. The explicit ARIA roles keep
 * the table semantics for screen readers while CSS changes the display type; the phone-only column
 * labels are real aria-hidden spans, so assistive tech reads the column header once, not twice. A row head is text or
 * any node (a status chip, several chips).
 */
export function FaqTable({
  caption,
  corner,
  columns,
  rows,
  className,
}: {
  caption: string;
  corner: string;
  columns: string[];
  rows: FaqTableRow[];
  className?: string;
}) {
  return (
    <div className={cn(panel, 'overflow-hidden', className)}>
      <table role="table" className="w-full text-left text-base max-sm:block">
        <caption className="bg-secondary border-ink/20 border-b-2 px-4 py-3 text-left text-base font-bold max-sm:block">
          {caption}
        </caption>
        <thead role="rowgroup" className="max-sm:sr-only">
          <tr role="row" className="border-ink/20 border-b-2">
            <th role="columnheader" scope="col" className="text-muted-foreground px-4 py-3 text-base font-semibold">
              {corner}
            </th>
            {columns.map(c => (
              <th key={c} role="columnheader" scope="col" className="px-4 py-3 text-base font-bold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-sm:block">
          {rows.map(r => (
            <tr
              key={r.key ?? String(r.head)}
              role="row"
              className="border-ink/15 border-b-2 border-dashed last:border-b-0 max-sm:flex max-sm:flex-col max-sm:gap-2 max-sm:px-4 max-sm:py-3.5"
            >
              <th
                role="rowheader"
                scope="row"
                className="font-display px-4 py-3.5 align-top text-base font-extrabold max-sm:p-0"
              >
                {r.head}
              </th>
              {r.cells.map((cell, i) => (
                <td
                  key={columns[i] ?? i}
                  role="cell"
                  className={cn(
                    'px-4 py-3.5 align-top',
                    // one column: the row title already says what the line is, so no repeated label on a phone
                    columns.length === 1
                      ? 'max-sm:p-0'
                      : 'max-sm:grid max-sm:grid-cols-[6.75rem_minmax(0,1fr)] max-sm:items-start max-sm:gap-3 max-sm:p-0',
                  )}
                >
                  {columns.length > 1 ? (
                    <span
                      aria-hidden="true"
                      data-testid="cell-label"
                      className="text-base font-semibold opacity-70 sm:hidden"
                    >
                      {columns[i]}
                    </span>
                  ) : null}
                  <span className="min-w-0">{cell}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
