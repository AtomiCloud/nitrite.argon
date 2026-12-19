'use client';
import { ChevronRight, Search, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { DataTable, type Column } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { StatusBadge } from '@/components/data/status-badge';
import { PendingResults } from '@/components/data/pending-results';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { UserPrincipalRes } from '@/lib/api/core/data-contracts';
import { cn } from '@/lib/utils';
import { isMaskedFor } from '@/features/pii/logic';
import { PiiText } from '@/features/pii/pii-text';
import { filtersToQuery, type UserFilters } from './query';
import { isWipedUser } from './wipe';

const FIELDS = [
  { key: 'username', label: 'searchByUsername', placeholder: 'usernamePlaceholder', autoComplete: 'off' },
  { key: 'userId', label: 'searchByUserId', placeholder: 'userIdPlaceholder', autoComplete: 'off' },
] as const;

const DEBOUNCE_MS = 300;

/** Role chips: filled = access roles from the login token, outlined = admin-granted tags. */
export function RoleChips({ user }: { user: Pick<UserPrincipalRes, 'roles' | 'extraRoles'> }) {
  const t = useTranslations('admin.users');
  const roles = user.roles ?? [];
  const extra = user.extraRoles ?? [];
  if (roles.length === 0 && extra.length === 0) return <span className="text-muted-foreground">{t('noRoles')}</span>;
  return (
    <span className="inline-flex flex-wrap justify-end gap-1 md:justify-start">
      {roles.map(r => (
        <span key={`r-${r}`} className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-medium">
          {r}
        </span>
      ))}
      {extra.map(r => (
        <span key={`e-${r}`} className="text-foreground/80 rounded-full border px-2 py-0.5 text-xs">
          {r}
        </span>
      ))}
    </span>
  );
}

export function UserAvatar({ name, className }: { name?: string | null; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
        className,
      )}
    >
      {name?.charAt(0)?.toUpperCase() || 'U'}
    </span>
  );
}

/**
 * Admin user directory (Mobbin ref: Stripe customers table + Expensify
 * filter bar). The URL is the source of truth: typing updates `?username=&
 * userId=&email=` after a short debounce (argon navigated per keystroke).
 */
export function UsersView({
  users,
  filters,
  viewerId,
}: {
  users: UserPrincipalRes[];
  filters: UserFilters;
  /** the signed-in admin: every other user's email arrives masked (src/features/pii) */
  viewerId: string;
}) {
  const t = useTranslations('admin.users');
  const ta = useTranslations('adminOps.users');
  const tf = useTranslations('fields');
  const tpii = useTranslations('adminOps.pii');
  const tb = useTranslations('busy');
  const router = useRouter();
  const pathname = usePathname();
  const [draft, setDraft] = useState<UserFilters>(filters);
  const [searching, startSearch] = useTransition();
  const [clearing, startClear] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasFilter = Boolean(filters.username || filters.userId || filters.email);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const push = (next: UserFilters, delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () => startSearch(() => router.replace(`${pathname}${filtersToQuery(next)}`, { scroll: false })),
      delay,
    );
  };

  const update = (key: keyof UserFilters, value: string) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    push(next, DEBOUNCE_MS);
  };

  const clear = () => {
    const next = { username: '', userId: '', email: '' };
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    startClear(() => router.replace(`${pathname}${filtersToQuery(next)}`, { scroll: false }));
  };

  const columns: Column<UserPrincipalRes>[] = [
    {
      key: 'user',
      header: tf('name'),
      cell: u => (
        <span className="flex items-center gap-3 text-left">
          <UserAvatar name={u.username} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{u.username}</span>
            <span className="text-muted-foreground truncate font-mono text-xs">{u.id}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'email',
      header: tf('email'),
      cell: u =>
        u.email ? (
          <PiiText
            value={u.email}
            masked={isMaskedFor({ isAdmin: true, userId: viewerId }, u.id)}
            className="break-all"
          />
        ) : (
          <span className="break-all">{t('notAvailable')}</span>
        ),
    },
    {
      key: 'status',
      header: tf('status'),
      cell: u =>
        isWipedUser(u) ? (
          <StatusBadge tone="danger">{ta('wipedShort')}</StatusBadge>
        ) : u.emailVerified ? (
          <StatusBadge tone="success">{t('verified')}</StatusBadge>
        ) : (
          <StatusBadge tone="warning">{t('unverified')}</StatusBadge>
        ),
    },
    { key: 'roles', header: t('roles'), cell: u => <RoleChips user={u} /> },
    {
      key: 'go',
      header: <span className="sr-only">{t('viewDetails')}</span>,
      mobile: false,
      align: 'right',
      cell: () => (
        <ChevronRight
          className="text-muted-foreground ml-auto size-4 transition-transform group-focus-within/row:translate-x-0.5 group-hover/row:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      ),
    },
  ];

  const busy = searching || clearing;
  const filtering = Boolean(hasFilter || draft.username || draft.userId || draft.email);
  const clearButton = (
    <Button
      type="button"
      variant="ghost"
      className="min-h-11"
      loading={clearing}
      loadingLabel={tb('clearing')}
      onClick={clear}
    >
      <X aria-hidden="true" />
      {ta('clearFilters')}
    </Button>
  );

  return (
    <>
      <p className="text-muted-foreground max-w-prose text-xs" data-testid="masked-search-hint">
        {tpii('searchHint')}
      </p>
      <form
        role="search"
        onSubmit={e => {
          e.preventDefault();
          push(draft, 0);
        }}
        className="surface flex flex-col gap-4 p-4"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {FIELDS.map(fl => (
            <div key={fl.key} className="flex flex-col gap-1.5">
              <Label htmlFor={`user-${fl.key}`}>{t(fl.label)}</Label>
              <div className="relative">
                <Search
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id={`user-${fl.key}`}
                  name={fl.key}
                  type="search"
                  inputMode="text"
                  autoComplete={fl.autoComplete}
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-11 pl-9"
                  placeholder={t(fl.placeholder)}
                  value={draft[fl.key]}
                  onChange={e => update(fl.key, e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>
      </form>

      <PendingResults pending={busy} className="flex flex-col gap-7">
        {users.length === 0 ? (
          // no table (and so no footer) to hang the count and the way out on
          <div className="flex min-h-11 items-center justify-between gap-2">
            <p className="text-muted-foreground text-sm" role="status" aria-live="polite" data-testid="users-count">
              {ta('resultCount', { count: users.length })}
            </p>
            {filtering ? clearButton : null}
          </div>
        ) : null}
        <DataTable
          stickyHead
          footer={
            <>
              <p role="status" aria-live="polite" data-testid="users-count">
                {ta('resultCount', { count: users.length })}
              </p>
              {filtering ? clearButton : null}
            </>
          }
          rows={users}
          columns={columns}
          rowKey={u => u.id ?? u.email ?? u.username ?? ''}
          rowHref={u => `/users/${u.id}`}
          caption={ta('title')}
          empty={<EmptyState title={t('noUsersFound')} body={hasFilter ? ta('noUsersHint') : undefined} />}
        />
      </PendingResults>
      <p className="text-muted-foreground max-w-prose text-xs">{t('extraRolesTip')}</p>
    </>
  );
}
