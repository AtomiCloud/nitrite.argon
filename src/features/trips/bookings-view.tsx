'use client';
import { Ticket } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { EmptyState } from '@/components/data/empty-state';
import { Button } from '@/components/ui/button';
import { ListFooter, RowList } from '@/components/data/row-list';
import { BOOKING_COLS, BookingListHead, BookingRow } from './booking-row';
import { bookingApi } from './api';
import { ListFilters } from './list-filters';
import {
  EMPTY_FILTERS,
  bookingsHref,
  countSignature,
  withoutMaskedSearch,
  clampPage,
  totalPages as pagesFor,
  withFilter,
  type BookingFilters,
} from './list-query';
import type { BookingListData } from './load';
import { Pagination } from './pagination';
import type { Actor } from './types';

type Loaded = Extract<BookingListData, { ok: true }>;

/**
 * /bookings client view. The URL is the source of truth for every filter and
 * the page (argon behaviour): changes go through router.replace and the
 * server re-renders the list. The total count is a separate client call that
 * only refetches when a SEARCH filter changes (not for page or sort).
 */
export function BookingsView({
  filters,
  data,
  actor,
  now,
}: {
  filters: BookingFilters;
  data: Loaded;
  actor: Actor;
  now: number;
}) {
  const t = useTranslations('bookings.list');
  const tt = useTranslations('trips.list');
  const tp = useTranslations('adminOps.pii');
  const tb = useTranslations('busy');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [count, setCount] = useState<{ sig: string; total: number | null } | null>(null);
  const countFilters = actor.isAdmin && filters.userId !== actor.userId ? withoutMaskedSearch(filters) : filters;
  const sig = countSignature(countFilters);
  const awaiting = new Set(data.awaitingRelease);

  // Non-admins keep their own id in the URL (the nav links add it; zinc scopes by it).
  const keep = actor.isAdmin ? {} : { userId: filters.userId || actor.userId };

  function go(next: BookingFilters) {
    // staff looking at somebody else's bookings cannot search or sort by the masked fields (zinc answers 400)
    const scoped = actor.isAdmin && next.userId !== actor.userId ? withoutMaskedSearch(next) : next;
    start(() => router.replace(bookingsHref({ ...scoped, ...keep }), { scroll: false }));
  }

  // Count only when the search signature changes; a stale answer is dropped.
  const latest = useRef(sig);
  useEffect(() => {
    latest.current = sig;
    let live = true;
    (async () => {
      const r = await bookingApi().searchCount(countFilters, t('countLoadError'));
      if (!live || latest.current !== sig) return;
      if (!r.ok) console.error(r.problem);
      // a failed count degrades to Prev/Next pagination
      setCount({ sig, total: r.ok ? r.data : null });
    })();
    return () => {
      live = false;
    };
    // `filters` is fully described by `sig` for the count request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const total = count?.sig === sig ? count.total : null;
  const pages = total == null ? null : pagesFor(total);
  // an old link past the last page (the list shrank, or a typed URL): once the count is known, replace the URL with
  // the nearest page that exists, filters kept
  const validPage = total == null ? null : clampPage(filters.page, total);
  useEffect(() => {
    if (validPage != null && validPage !== filters.page) go({ ...filters, page: validPage });
    // `go` and `filters` only matter when the page is out of range
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validPage, filters.page]);
  const filtered =
    filters.status !== '' ||
    filters.date !== '' ||
    filters.direction !== '' ||
    filters.passengerName !== '' ||
    filters.passportNumber !== '';

  return (
    <div className="flex flex-col gap-5">
      {actor.isAdmin && filters.userId !== actor.userId ? (
        <p className="text-muted-foreground max-w-prose text-xs" data-testid="masked-search-hint">
          {tp('searchHint')}
        </p>
      ) : null}
      <ListFilters
        filters={filters}
        isAdmin={actor.isAdmin}
        maskedSearch={actor.isAdmin && filters.userId !== actor.userId}
        timings={data.timings}
        pending={pending}
        onChange={patch => go(withFilter(filters, patch))}
        onClear={() => go({ ...EMPTY_FILTERS })}
      />

      {data.bookings.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={filtered ? tt('emptyFiltered') : t('empty')}
          body={filtered ? undefined : tt('emptyBody')}
          action={
            filtered ? (
              <Button
                variant="outline"
                loading={pending}
                loadingLabel={tb('clearing')}
                onClick={() => go({ ...EMPTY_FILTERS })}
              >
                {tt('clearFilters')}
              </Button>
            ) : (
              <Button asChild>
                <Link href="/schedules">{tt('bookCta')}</Link>
              </Button>
            )
          }
        />
      ) : (
        <RowList
          cols={BOOKING_COLS}
          head={<BookingListHead />}
          label={t('title')}
          busy={pending}
          footer={
            <Pagination
              page={filters.page}
              totalPages={pages}
              total={total}
              hasMore={data.hasMore}
              hrefFor={p => bookingsHref({ ...filters, ...keep, page: p })}
            />
          }
          data-testid="booking-list"
        >
          {data.bookings.map(b => (
            <BookingRow key={b.id} booking={b} actor={actor} awaitingRelease={awaiting.has(b.id)} now={now} />
          ))}
        </RowList>
      )}

      {data.bookings.length === 0 && filters.page > 1 ? (
        // a page past the end: no rows to hang the footer on, so give the way back its own bar
        <ListFooter className="bg-card border-ink shadow-pop rounded-[1.25rem] border-2">
          <Pagination
            page={filters.page}
            totalPages={pages}
            total={total}
            hasMore={data.hasMore}
            hrefFor={p => bookingsHref({ ...filters, ...keep, page: p })}
          />
        </ListFooter>
      ) : null}
    </div>
  );
}
