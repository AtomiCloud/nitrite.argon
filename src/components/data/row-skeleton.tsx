import { RowCell, RowItem, RowList } from '@/components/data/row-list';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Loading placeholder that IS the list: the same ink-framed `RowList`, the same row padding and phone areas, with
 * a tile, two text bars and a value bar per row (talabat / Mercury refs). Nothing jumps when the data lands.
 *
 * It is decoration only: the route's one live status is the delayed one in LoadingSeal (a second, immediate `role=status`
 * here made a slow navigation announce twice and a fast one announce once for nothing).
 */
export function RowSkeleton({
  rows = 5,
  cols = 'auto minmax(0,1.5fr) minmax(0,1fr) auto',
  tags = false,
  actions = false,
  className,
}: {
  rows?: number;
  /** desktop column template, four tracks: tile, title, sub, value (match the real list's first/last `auto` tracks) */
  cols?: string;
  /** a row of status-chip placeholders under the text (phones) */
  tags?: boolean;
  /** a full-width action bar at the end of each row (phones) */
  actions?: boolean;
  className?: string;
}) {
  return (
    <div aria-hidden="true" data-testid="row-skeleton" className={className}>
      <RowList cols={cols} className="pointer-events-none">
        {Array.from({ length: rows }, (_, i) => (
          <RowItem key={i} className="hover:bg-transparent">
            <RowCell area="lead">
              <Skeleton className="size-12 rounded-xl" />
            </RowCell>
            <RowCell area="title">
              <Skeleton className="h-3.5 w-32 max-w-full rounded-full" />
            </RowCell>
            <RowCell area="sub">
              <Skeleton className="h-3 w-48 max-w-full rounded-full" />
            </RowCell>
            <RowCell area="value" align="end" className={cn('flex justify-end')}>
              <Skeleton className="h-3.5 w-16 rounded-full" />
            </RowCell>
            {tags ? (
              <RowCell area="tags" className="flex gap-2 lg:hidden">
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </RowCell>
            ) : null}
            {actions ? (
              <RowCell area="actions" className="lg:hidden">
                <Skeleton className="h-11 rounded-xl" />
                <Skeleton className="h-11 rounded-xl" />
              </RowCell>
            ) : null}
          </RowItem>
        ))}
      </RowList>
    </div>
  );
}
