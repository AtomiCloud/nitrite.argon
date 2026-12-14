'use client';
import { Ticket } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { EmptyState } from '@/components/data/empty-state';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import { BookingCard } from './booking-card';
import { ListFilters } from './list-filters';
import {
  EMPTY_FILTERS,
  bookingsHref,
  countRequest,
  countSignature,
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
  const router = useRouter();
  const [pending, start] = useTransition();
  const [count, setCount] = useState<{ sig: string; total: number | null } | null>(null);
  const sig = countSignature(filters);
  const awaiting = new Set(data.awaitingRelease);

  // Non-admins keep their own id in the URL (the nav links add it; zinc scopes by it).
  const keep = actor.isAdmin ? {} : { userId: filters.userId || actor.userId };

  function go(next: BookingFilters) {
    start(() => router.replace(bookingsHref({ ...next, ...keep }), { scroll: false }));
  }

  // Count only when the search signature changes; a stale answer is dropped.
  const latest = useRef(sig);
  useEffect(() => {
    latest.current = sig;
    let live = true;
    (async () => {
      const r = await callApi(
        () => browserApi().vBookingSearchCountDetail('1', countRequest(filters)),
        t('countLoadError'),
      );
      if (!live || latest.current !== sig) return;
      if (!r.ok) console.error(r.problem);
      // a failed count degrades to Prev/Next pagination
      setCount({ sig, total: r.ok ? r.data.total : null });
    })();
    return () => {
      live = false;
    };
    // `filters` is fully described by `sig` for the count request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const total = count?.sig === sig ? count.total : null;
  const pages = total == null ? null : pagesFor(total);
  const filtered =
    filters.status !== '' ||
    filters.date !== '' ||
    filters.direction !== '' ||
    filters.passengerName !== '' ||
    filters.passportNumber !== '';

  return (
    <div className="flex flex-col gap-5">
      <ListFilters
        filters={filters}
        isAdmin={actor.isAdmin}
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
              <Button variant="outline" onClick={() => go({ ...EMPTY_FILTERS })}>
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
        <ul
          className={`grid gap-3 transition-opacity lg:grid-cols-2 lg:gap-4 ${pending ? 'opacity-60' : ''}`}
          data-testid="booking-list"
        >
          {data.bookings.map((b, index) => (
            <BookingCard
              key={b.id}
              index={index}
              booking={b}
              actor={actor}
              awaitingRelease={awaiting.has(b.id)}
              now={now}
            />
          ))}
        </ul>
      )}

      {data.bookings.length > 0 || filters.page > 1 ? (
        <Pagination
          page={filters.page}
          totalPages={pages}
          total={total}
          hasMore={data.hasMore}
          hrefFor={p => bookingsHref({ ...filters, ...keep, page: p })}
        />
      ) : null}
    </div>
  );
}
