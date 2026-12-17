'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import { ELLIPSIS, PAGE_SIZE, pageItems } from './list-query';

/**
 * The closing bar of a list: "1–20 of 25 results" on the left, prev / numbered pages / next on the right. Put it in
 * the `footer` of a <RowList> or <DataTable> so it sits inside the frame. Tapping "Page X of Y" or a gap opens a
 * tap-only grid of every page (argon: the owner mandated no typing inputs, so the on-screen keyboard never pops up).
 * One page or less: just the count, no pager (nowhere to go). `total` null = the count failed: degrade to
 * "Page N" with Next enabled only while the last page was full.
 */
export function Pagination({
  page,
  totalPages,
  total,
  hasMore,
  hrefFor,
}: {
  page: number;
  totalPages: number | null;
  total: number | null;
  hasMore: boolean;
  hrefFor: (page: number) => string;
}) {
  const t = useTranslations('bookings.list');
  const f = useFormat();
  const [pickerOpen, setPickerOpen] = useState(false);
  const items = totalPages == null ? [] : pageItems(page, totalPages);
  const nextDisabled = totalPages == null ? !hasMore : page >= totalPages;
  // one page (or none): the pager has nowhere to go
  const single = totalPages != null && totalPages <= 1;
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = total == null ? from : Math.min(page * PAGE_SIZE, total);

  const step = (label: string, target: number, disabled: boolean, icon: React.ReactNode, iconFirst: boolean) => {
    const content = (
      <>
        {iconFirst ? icon : null}
        <span className="hidden sm:inline">{label}</span>
        {iconFirst ? null : icon}
      </>
    );
    return disabled ? (
      <Button variant="outline" className="h-11 min-w-11 px-3" disabled aria-label={label}>
        {content}
      </Button>
    ) : (
      <Button asChild variant="outline" className="h-11 min-w-11 px-3">
        <Link href={hrefFor(target)} aria-label={label} rel={iconFirst ? 'prev' : 'next'}>
          {content}
        </Link>
      </Button>
    );
  };

  return (
    <div className="contents" data-testid="pagination">
      <p className="min-w-0 leading-tight" data-testid="pagination-summary">
        {totalPages != null && total != null ? (
          single ? (
            t('totalResults', { count: total })
          ) : (
            <>
              <button
                type="button"
                className="text-foreground focus-visible:outline-ink -ml-1 block min-h-9 rounded-md px-1 font-semibold underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
                onClick={() => setPickerOpen(true)}
              >
                {t('pageOf', { page, total: totalPages })}
              </button>
              <span className="tabular">{t('range', { from: f.number(from), to: f.number(to), total })}</span>
            </>
          )
        ) : (
          t('pageLabel', { page })
        )}
      </p>
      {single ? null : (
        <nav aria-label={t('pickPage')} className="flex items-center gap-1.5" data-testid="pager-controls">
          {step(t('previous'), page - 1, page <= 1, <ChevronLeft aria-hidden="true" />, true)}
          <div className="hidden items-center gap-1.5 sm:flex">
            {items.map((p, i) =>
              p === ELLIPSIS ? (
                <Button
                  key={`gap-${i}`}
                  variant="ghost"
                  className="text-muted-foreground size-11 px-0"
                  aria-label={t('pickPage')}
                  onClick={() => setPickerOpen(true)}
                >
                  …
                </Button>
              ) : (
                <Button key={p} asChild variant={p === page ? 'default' : 'outline'} className="size-11 px-0">
                  <Link href={hrefFor(p)} aria-current={p === page ? 'page' : undefined}>
                    {p}
                  </Link>
                </Button>
              ),
            )}
          </div>
          {step(t('next'), page + 1, nextDisabled, <ChevronRight aria-hidden="true" />, false)}
        </nav>
      )}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('pickPage')}</DialogTitle>
          </DialogHeader>
          <div className="grid max-h-72 grid-cols-5 gap-2 overflow-y-auto p-1">
            {Array.from({ length: totalPages ?? 0 }, (_, i) => i + 1).map(p => (
              <Button key={p} asChild variant={p === page ? 'default' : 'outline'} className={cn('h-11 w-full px-0')}>
                <Link href={hrefFor(p)} onClick={() => setPickerOpen(false)}>
                  {p}
                </Link>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
