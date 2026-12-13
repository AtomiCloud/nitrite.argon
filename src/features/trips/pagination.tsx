'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import { ELLIPSIS, pageItems } from './list-query';

/**
 * Prev / numbered pages / next, plus "Page X of Y · N results". Tapping the
 * indicator or a gap opens a tap-only grid of every page (argon: the owner
 * mandated no typing inputs, so the on-screen keyboard never pops up).
 * `total` null = the count failed: degrade to "Page N" with Next enabled only
 * while the last page was full.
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
    <nav aria-label={t('pickPage')} className="flex flex-col items-center gap-3" data-testid="pagination">
      <div className="flex flex-wrap items-center justify-center gap-1.5">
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
      </div>
      <p className="text-muted-foreground text-sm">
        {totalPages != null && total != null ? (
          <>
            <button
              type="button"
              className="hover:text-foreground focus-visible:ring-ring min-h-9 rounded-md px-1 underline decoration-dotted underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
              onClick={() => setPickerOpen(true)}
            >
              {t('pageOf', { page, total: totalPages })}
            </button>
            {' · '}
            {t('totalResults', { count: f.number(total) })}
          </>
        ) : (
          t('pageLabel', { page })
        )}
      </p>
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
    </nav>
  );
}
