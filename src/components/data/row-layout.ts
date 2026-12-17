/**
 * Phone layout of a <RowList> row (src/components/data/row-list.tsx). The grid
 * areas themselves are the `row-grid` utility in src/app/globals.css; this maps
 * each cell's `area` to its phone placement. md/lg desktop placement is DOM order.
 */
export type RowArea = 'lead' | 'title' | 'sub' | 'meta' | 'tags' | 'value' | 'actions' | 'none';

/** The named phone areas, row by row, as in the `row-grid` utility. */
export const ROW_PHONE_AREAS = [
  ['lead', 'title', 'value'],
  ['lead', 'sub', 'value'],
  ['lead', 'meta', 'meta'],
  ['lead', 'tags', 'tags'],
  ['actions', 'actions', 'actions'],
] as const;

const AREA: Record<RowArea, string> = {
  lead: 'max-lg:[grid-area:lead] max-lg:mr-3 max-lg:self-start',
  title: 'max-lg:[grid-area:title] max-lg:self-center',
  sub: 'max-lg:[grid-area:sub] max-lg:mt-0.5',
  meta: 'max-lg:[grid-area:meta] max-lg:mt-1',
  tags: 'max-lg:[grid-area:tags] max-lg:mt-2',
  value: 'max-lg:[grid-area:value] max-lg:ml-3 max-lg:self-start max-lg:text-right',
  actions:
    'max-lg:[grid-area:actions] max-lg:mt-3 flex flex-wrap items-center gap-2 lg:justify-end max-lg:[&>*]:min-h-11 max-lg:[&>*]:flex-1',
  none: 'max-lg:hidden',
};

/** Classes of one cell: its phone area, then alignment and stacking. */
export function rowCellClass({
  area,
  align = 'start',
  interactive = false,
}: {
  area: RowArea;
  align?: 'start' | 'end';
  interactive?: boolean;
}): string {
  return [
    'min-w-0',
    AREA[area],
    align === 'end' ? 'tabular lg:justify-self-end lg:text-right' : '',
    interactive ? 'relative z-[1]' : '',
  ]
    .filter(Boolean)
    .join(' ');
}
