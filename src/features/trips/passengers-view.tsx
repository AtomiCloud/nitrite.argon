'use client';
import { Search, UserRound, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { EmptyState } from '@/components/data/empty-state';
import { StatusBadge } from '@/components/data/status-badge';
import { Input } from '@/components/ui/input';
import { useFormat } from '@/hooks/use-format';
import type { PassengerPrincipalRes } from '@/lib/api/core/data-contracts';
import { fromZincDateString } from '@/features/purchase/schema';
import { DeletePassengerDialog } from './delete-passenger-dialog';
import { PassengerFormDialog } from './passenger-form-dialog';
import { passengersHref } from './passengers-query';
import type { Actor } from './types';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase();
}

function DebouncedSearch({
  value,
  onCommit,
  label,
  placeholder,
}: {
  value: string;
  onCommit: (v: string) => void;
  label: string;
  placeholder: string;
}) {
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
 * /passengers (Mobbin refs: Going "My airports" cards with edit/remove, Square
 * customer list). Search by name (and, for admins, by user id) writes to the
 * URL; every card has edit + delete.
 */
export function PassengersView({
  passengers,
  filters,
  actor,
}: {
  passengers: PassengerPrincipalRes[];
  filters: { userId: string; search: string };
  actor: Actor;
}) {
  const t = useTranslations('passengers');
  const tn = useTranslations('trips.passengers');
  const tg = useTranslations('passengers.gender');
  const f = useFormat();
  const router = useRouter();
  const [pending, start] = useTransition();
  // non-admins keep their own id in the URL, as the nav links do
  const keep = actor.isAdmin ? {} : { userId: filters.userId || actor.userId };
  const go = (next: { userId: string; search: string }) =>
    start(() => router.replace(passengersHref({ ...next, ...keep }), { scroll: false }));

  return (
    <div className="flex flex-col gap-5">
      <div className={`grid gap-3 ${actor.isAdmin ? 'sm:grid-cols-2' : ''}`}>
        <DebouncedSearch
          value={filters.search}
          onCommit={v => go({ ...filters, search: v })}
          label={t('list.searchPlaceholder')}
          placeholder={t('list.searchPlaceholder')}
        />
        {actor.isAdmin ? (
          <DebouncedSearch
            value={filters.userId}
            onCommit={v => go({ ...filters, userId: v.trim() })}
            label={t('list.filterByUserIdPlaceholder')}
            placeholder={t('list.filterByUserIdPlaceholder')}
          />
        ) : null}
      </div>

      {passengers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('list.emptyState')}
          body={filters.search ? undefined : tn('emptyBody')}
          action={<PassengerFormDialog userId={filters.userId || actor.userId} />}
        />
      ) : (
        <>
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {tn('count', { count: passengers.length })}
          </p>
          <ul
            className={`grid gap-3 transition-opacity md:grid-cols-2 ${pending ? 'opacity-60' : ''}`}
            data-testid="passenger-list"
          >
            {passengers.map(p => {
              const name = p.fullName ?? '';
              const owner = p.userId ?? actor.userId;
              const expiry = fromZincDateString(p.passportExpiry);
              return (
                <li key={p.id} className="surface flex items-center gap-3 p-3 pl-4 sm:p-4" data-testid="passenger-card">
                  <span
                    className="bg-sun text-sun-foreground font-display flex size-12 shrink-0 -rotate-3 items-center justify-center rounded-full text-base font-extrabold"
                    aria-hidden="true"
                  >
                    {initials(name) || <UserRound className="size-5" />}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex flex-col items-start gap-1">
                      {actor.isAdmin && p.userId ? (
                        <Link
                          href={`/users/${p.userId}`}
                          className="font-display text-lg font-extrabold break-words hover:underline"
                        >
                          {name}
                        </Link>
                      ) : (
                        <span className="font-display text-lg font-extrabold break-words">{name}</span>
                      )}
                      <StatusBadge tone={p.gender === 'M' ? 'info' : 'warning'}>
                        {p.gender === 'M' ? tg('male') : p.gender === 'F' ? tg('female') : (p.gender ?? '')}
                      </StatusBadge>
                    </div>
                    <p className="text-muted-foreground tabular text-sm uppercase">{p.passportNumber}</p>
                    {expiry ? (
                      <p className="text-muted-foreground text-xs">
                        {tn('expires', { date: f.calendarDate(expiry, { dateStyle: 'medium' }) })}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center">
                    <PassengerFormDialog passenger={p} userId={actor.isAdmin ? owner : actor.userId} />
                    <DeletePassengerDialog passenger={p} userId={actor.isAdmin ? owner : actor.userId} />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
