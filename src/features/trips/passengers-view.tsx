'use client';
import { Search, UserRound, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useImperativeHandle, useRef, useState, useTransition } from 'react';
import { EmptyState } from '@/components/data/empty-state';
import { RowCell, RowHead, RowHeadCell, RowItem, RowList } from '@/components/data/row-list';
import { StatusBadge } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFormat } from '@/hooks/use-format';
import type { Passenger } from './model';
import { fromZincDateString } from '@/features/purchase/schema';
import { isMaskedFor } from '@/features/pii/logic';
import { useRevealedPassenger } from '@/features/pii/overlay';
import { PiiText } from '@/features/pii/pii-text';
import { RevealButton } from '@/features/pii/reveal-button';
import { DeletePassengerDialog } from './delete-passenger-dialog';
import { PassengerFormDialog } from './passenger-form-dialog';
import { passengersHref } from './passengers-query';
import type { Actor } from './types';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase();
}

/** What the parent can ask of a `DebouncedSearch`. */
type SearchHandle = {
  /** drop any keystroke still waiting in the debounce, empty the field and put the cursor back in it */
  clear: () => void;
};

function DebouncedSearch({
  value,
  onCommit,
  label,
  placeholder,
  handleRef,
}: {
  value: string;
  onCommit: (v: string) => void;
  label: string;
  placeholder: string;
  handleRef?: React.Ref<SearchHandle>;
}) {
  const [text, setText] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useImperativeHandle(handleRef, () => ({
    clear: () => {
      // synchronously, before the caller replaces the URL: a queued commit would put the discarded text back
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      setText('');
      inputRef.current?.focus();
    },
  }));
  const latest = useRef(onCommit);
  useEffect(() => {
    latest.current = onCommit;
  });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(value);
  }, [value]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  return (
    <div className="relative">
      <Search
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        aria-label={label}
        placeholder={placeholder}
        value={text}
        autoComplete="off"
        spellCheck={false}
        className="h-11 pl-9"
        onChange={e => {
          const v = e.target.value;
          setText(v);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => latest.current(v), 300);
        }}
      />
    </div>
  );
}

/**
 * One saved passenger as a row. Staff looking at another user's passenger see it masked (name, passport) until
 * they reveal that user (src/features/pii); editing needs the real values, so the edit button waits for the reveal
 * instead of saving masked text over the real passenger.
 */
function PassengerRow({ passenger: listed, actor }: { passenger: Passenger; actor: Actor }) {
  const tn = useTranslations('trips.passengers');
  const tg = useTranslations('passengers.gender');
  const f = useFormat();
  const masked = isMaskedFor(actor, listed.userId);
  const { passenger: p, revealed } = useRevealedPassenger(listed, masked);
  const name = p.fullName ?? '';
  const owner = p.userId ?? actor.userId;
  const expiry = fromZincDateString(p.passportExpiry);
  const scope = actor.isAdmin ? owner : actor.userId;
  return (
    <RowItem data-testid="passenger-card">
      <RowCell area="lead">
        <span
          className="bg-sun text-sun-foreground font-display flex size-11 -rotate-3 items-center justify-center rounded-full text-sm font-extrabold"
          aria-hidden="true"
        >
          {initials(name) || <UserRound className="size-5" />}
        </span>
      </RowCell>
      <RowCell area="title" interactive={actor.isAdmin && !!p.userId}>
        {actor.isAdmin && p.userId ? (
          <Link
            href={`/users/${p.userId}`}
            className="font-display text-lg leading-tight font-extrabold break-words hover:underline"
          >
            <PiiText value={name} masked={masked} revealed={revealed} />
          </Link>
        ) : (
          <span className="font-display text-lg leading-tight font-extrabold break-words">{name}</span>
        )}
      </RowCell>
      <RowCell area="sub">
        <span className="sr-only">{tn('colPassport')} </span>
        <PiiText
          value={p.passportNumber}
          masked={masked}
          revealed={revealed}
          className="text-muted-foreground lg:text-foreground tabular text-sm tracking-wide uppercase"
        />
      </RowCell>
      <RowCell area="tags">
        <StatusBadge tone={p.gender === 'M' ? 'info' : 'warning'}>
          {p.gender === 'M' ? tg('male') : p.gender === 'F' ? tg('female') : (p.gender ?? '')}
        </StatusBadge>
      </RowCell>
      <RowCell area="meta">
        {expiry ? (
          <>
            <span className="text-muted-foreground text-xs lg:hidden">
              {tn('expires', { date: f.calendarDate(expiry, { dateStyle: 'medium' }) })}
            </span>
            <span className="tabular hidden text-sm lg:inline">
              <span className="sr-only">{tn('colExpiry')} </span>
              {f.calendarDate(expiry, { dateStyle: 'medium' })}
            </span>
          </>
        ) : null}
      </RowCell>
      <RowCell area="value" interactive className="flex items-center justify-end gap-2">
        {masked && p.userId ? (
          <RevealButton userId={p.userId} who={listed.fullName ?? undefined} iconOnly variant="outline" />
        ) : null}
        {masked && !revealed ? null : <PassengerFormDialog passenger={p} userId={scope} />}
        <DeletePassengerDialog key={revealed ? 'revealed' : 'masked'} passenger={masked ? listed : p} userId={scope} />
      </RowCell>
    </RowItem>
  );
}

/**
 * /passengers (Mobbin refs: Going "My airports" cards with edit/remove, Square
 * customer list). Search by name (and, for admins, by user id) writes to the
 * URL; every card has edit + delete.
 */
export function PassengersView({
  passengers,
  filters,
  actor,
}: {
  passengers: Passenger[];
  filters: { userId: string; search: string };
  actor: Actor;
}) {
  const t = useTranslations('passengers');
  const tn = useTranslations('trips.passengers');
  const tps = useTranslations('trips.passengerSearch');
  const ts = useTranslations('system');
  const tpii = useTranslations('adminOps.pii');
  const router = useRouter();
  const [pending, start] = useTransition();
  // non-admins keep their own id in the URL, as the nav links do
  const searchRef = useRef<SearchHandle>(null);
  const keep = actor.isAdmin ? {} : { userId: filters.userId || actor.userId };
  // staff cannot search another user's passengers by name: it is masked for them (zinc answers 400)
  const nameSearch = !actor.isAdmin || filters.userId === actor.userId;
  const go = (next: { userId: string; search: string }) =>
    start(() =>
      router.replace(
        passengersHref({ ...next, search: actor.isAdmin && next.userId !== actor.userId ? '' : next.search, ...keep }),
        { scroll: false },
      ),
    );

  return (
    <div className="flex flex-col gap-5">
      <div className={`grid gap-3 ${actor.isAdmin && nameSearch ? 'sm:grid-cols-2' : ''}`}>
        {nameSearch ? (
          <DebouncedSearch
            handleRef={searchRef}
            value={filters.search}
            onCommit={v => go({ ...filters, search: v })}
            label={tps('label')}
            placeholder={tps('placeholder')}
          />
        ) : null}
        {actor.isAdmin ? (
          <DebouncedSearch
            value={filters.userId}
            onCommit={v => go({ ...filters, userId: v.trim() })}
            label={t('list.filterByUserIdPlaceholder')}
            placeholder={t('list.filterByUserIdPlaceholder')}
          />
        ) : null}
      </div>

      {!nameSearch ? (
        <p className="text-muted-foreground max-w-prose text-xs" data-testid="masked-search-hint">
          {tpii('searchHint')}
        </p>
      ) : null}

      {passengers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('list.emptyState')}
          body={filters.search ? ts('noMatches', { query: filters.search }) : tn('emptyBody')}
          action={<PassengerFormDialog userId={filters.userId || actor.userId} />}
          secondaryAction={
            filters.search ? (
              <Button
                variant="outline"
                onClick={() => {
                  // first drop a pending keystroke and hand focus to the search field (the button is about to
                  // leave the page), then replace the URL
                  searchRef.current?.clear();
                  go({ ...filters, search: '' });
                }}
              >
                {ts('clearSearch')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {tn('count', { count: passengers.length })}
          </p>
          <RowList
            cols="auto minmax(0,1.5fr) minmax(0,1fr) 6.5rem minmax(0,1fr) auto"
            label={t('list.pageTitle')}
            busy={pending}
            data-testid="passenger-list"
            head={
              <RowHead>
                <RowHeadCell />
                <RowHeadCell>{tn('colName')}</RowHeadCell>
                <RowHeadCell>{tn('colPassport')}</RowHeadCell>
                <RowHeadCell>{tn('colGender')}</RowHeadCell>
                <RowHeadCell>{tn('colExpiry')}</RowHeadCell>
                <RowHeadCell align="end">
                  <span className="sr-only">{tn('colActions')}</span>
                </RowHeadCell>
              </RowHead>
            }
          >
            {passengers.map(p => (
              <PassengerRow key={p.id} passenger={p} actor={actor} />
            ))}
          </RowList>
        </>
      )}
    </div>
  );
}
