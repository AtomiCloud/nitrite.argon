import { parseQueryDate, isDirection } from '@/features/schedules/query';
import { one, type SearchParams } from '@/lib/search-params';

/** zinc page size for the bookings list (argon `PAGE_SIZE`). */
export const PAGE_SIZE = 20;

/** `SortBy` values zinc accepts ('' = newest travel date first, the server default). */
export const SORT_KEYS = {
  '': 'sortNewest',
  Timing: 'sortTiming',
  PassengerName: 'sortPassengerName',
  PassportNumber: 'sortPassportNumber',
  BuyTime: 'sortBuyTime',
  FulfilTime: 'sortFulfilTime',
} as const;
export type SortBy = keyof typeof SORT_KEYS;

export function isSortBy(v: unknown): v is SortBy {
  return typeof v === 'string' && Object.hasOwn(SORT_KEYS, v);
}

/** Everything in the /bookings query string. Empty string = not filtered. */
export interface BookingFilters {
  userId: string;
  /** dd-MM-yyyy */
  date: string;
  direction: '' | 'WToJ' | 'JToW';
  status: string;
  /** HH:mm:ss */
  time: string;
  sortBy: SortBy;
  passengerName: string;
  passportNumber: string;
  /** admin: only several-times bookings ('true'); empty = not filtered */
  multiSlot: '' | 'true';
  /** admin: the bookings of one "keep us on the same train" party */
  partyId: string;
  /** 1-based; invalid or <= 0 → 1 */
  page: number;
}

export const EMPTY_FILTERS: BookingFilters = {
  userId: '',
  date: '',
  direction: '',
  status: '',
  time: '',
  sortBy: '',
  passengerName: '',
  passportNumber: '',
  multiSlot: '',
  partyId: '',
  page: 1,
};

/** argon: `parseInt(page, 10)`; anything not a positive integer means page 1. */
export function parsePage(raw: string | null | undefined): number {
  const n = Number.parseInt(raw ?? '1', 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function parseFilters(sp: Awaited<SearchParams>): BookingFilters {
  const direction = one(sp.direction);
  const sortBy = one(sp.sortBy);
  const date = one(sp.date) ?? '';
  const time = one(sp.time) ?? '';
  return {
    userId: one(sp.userId) ?? '',
    // a malformed date would only make zinc answer 400; treat it as no filter
    date: parseQueryDate(date) ? date : '',
    direction: isDirection(direction) ? direction : '',
    status: one(sp.status) ?? '',
    time: /^\d{2}:\d{2}:\d{2}$/.test(time) ? time : '',
    sortBy: isSortBy(sortBy) ? sortBy : '',
    passengerName: one(sp.passengerName) ?? '',
    passportNumber: one(sp.passportNumber) ?? '',
    multiSlot: one(sp.multiSlot) === 'true' ? 'true' : '',
    partyId: /^[0-9a-f-]{8,40}$/i.test(one(sp.partyId) ?? '') ? (one(sp.partyId) ?? '') : '',
    page: parsePage(one(sp.page)),
  };
}

/**
 * Query string for a filter state. Empty filters are omitted (cleaner URLs
 * than argon's `status=&time=&…`; zinc treats both the same). `page` is only
 * written for pages > 1.
 */
export function filtersToQuery(f: BookingFilters): string {
  const p = new URLSearchParams();
  for (const k of [
    'userId',
    'date',
    'direction',
    'status',
    'time',
    'sortBy',
    'passengerName',
    'passportNumber',
    'multiSlot',
    'partyId',
  ] as const) {
    if (f[k] !== '') p.set(k, f[k]);
  }
  if (f.page > 1) p.set('page', String(f.page));
  return p.toString();
}

export function bookingsHref(f: BookingFilters): string {
  const q = filtersToQuery(f);
  return q ? `/bookings?${q}` : '/bookings';
}

/**
 * Staff cannot search or sort by passenger name or passport number on other users' bookings (zinc answers 400:
 * those fields are masked for them; search by username or user id instead). This drops those filters from a
 * filter set, e.g. from an old link, so the page never asks for what zinc refuses.
 */
export function withoutMaskedSearch(f: BookingFilters): BookingFilters {
  return {
    ...f,
    passengerName: '',
    passportNumber: '',
    sortBy: f.sortBy === 'PassengerName' || f.sortBy === 'PassportNumber' ? '' : f.sortBy,
  };
}

/** The admin's several-times filters, as zinc's query: sent only when set, so every other request is unchanged. */
export const slotQuery = (f: Pick<BookingFilters, 'multiSlot' | 'partyId'>) => ({
  ...(f.multiSlot === 'true' ? { MultiSlot: true } : {}),
  ...(f.partyId !== '' ? { PartyId: f.partyId } : {}),
});

/** Any filter/sort change resets to page 1 (argon `triggerSearch` drops `page`). */
export function withFilter(f: BookingFilters, patch: Partial<Omit<BookingFilters, 'page'>>): BookingFilters {
  const next = { ...f, ...patch, page: 1 };
  // A departure time only makes sense within one direction: drop it when the direction changes or clears.
  if ('direction' in patch && patch.direction !== f.direction) next.time = '';
  return next;
}

/**
 * What the result count depends on: the search filters, NOT the page or sort.
 * Flipping pages or re-sorting must not refetch the count.
 */
export function countSignature(f: BookingFilters): string {
  return JSON.stringify([
    f.userId,
    f.date,
    f.direction,
    f.status,
    f.time,
    f.passengerName,
    f.passportNumber,
    f.multiSlot,
    f.partyId,
  ]);
}

/** Marks a gap in {@link pageItems}. */
export const ELLIPSIS = -1;

/** Numbered pages with gaps: 1 … 5 6 [7] 8 9 … 14 (current ±2 plus first and last). */
export function pageItems(current: number, total: number): number[] {
  const wanted = new Set(
    [1, total, current - 2, current - 1, current, current + 1, current + 2].filter(p => p >= 1 && p <= total),
  );
  const items: number[] = [];
  let prev = 0;
  for (const p of [...wanted].sort((a, b) => a - b)) {
    if (p - prev > 1) items.push(ELLIPSIS);
    items.push(p);
    prev = p;
  }
  return items;
}

export function totalPages(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

/** The nearest page that exists once the count is known: an old link past the end lands on the last page (1 for none). */
export function clampPage(page: number, total: number): number {
  return Math.min(Math.max(1, page), totalPages(total));
}
