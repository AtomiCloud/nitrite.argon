'use client';
import { ShieldCheck, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { DataTable, type Column } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFormat } from '@/hooks/use-format';
import { Pagination } from '@/features/trips/pagination';
import { AUDIT_KINDS, auditHref, parseAuditFilters, type AuditFilters } from './audit-query';
import type { AuditPage, AuditRow } from './model';

const OUTCOME_TONE: Record<AuditRow['outcome'], Tone> = {
  Success: 'success',
  Mismatch: 'warning',
  RateLimited: 'danger',
  NotApplicable: 'neutral',
  Failed: 'danger',
  Unknown: 'neutral',
};

const DEBOUNCE_MS = 300;

/**
 * The PII access log (admin only): who unmasked whose details, when, why and how it ended. Ids and usernames
 * only, never personal data. The URL is the source of truth: the filters write it as you type.
 */
export function AuditView({ page, filters }: { page: AuditPage; filters: AuditFilters }) {
  const { rows, pageSize, total } = page;
  const t = useTranslations('adminOps.pii.log');
  const f = useFormat();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState(filters);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // the last URL this view wrote itself: any other URL change (a pill, back/forward, a typed link) resets the draft
  const wrote = useRef(auditHref(filters));
  const urlKey = auditHref(filters);
  const filtering = Boolean(filters.subjectUserId || filters.actorUserId || filters.kind || filters.from || filters.to);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  useEffect(() => {
    if (urlKey === wrote.current) return;
    // another navigation won: cancel a stale debounce and show what the URL says
    if (timer.current) clearTimeout(timer.current);
    wrote.current = urlKey;
    setDraft(parseAuditFilters(Object.fromEntries(new URL(urlKey, 'http://x').searchParams)));
  }, [urlKey]);

  const push = (next: AuditFilters, delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    wrote.current = auditHref({ ...next, page: 1 });
    timer.current = setTimeout(
      () => start(() => router.replace(auditHref({ ...next, page: 1 }), { scroll: false })),
      delay,
    );
  };
  const update = (key: 'subjectUserId' | 'actorUserId' | 'from' | 'to', value: string, delay = DEBOUNCE_MS) => {
    // the kind lives in the URL (the pills), so it is always the current one, never the draft's first copy
    const next = { ...draft, kind: filters.kind, [key]: value };
    setDraft(next);
    push(next, delay);
  };
  const clear = () => {
    const next: AuditFilters = { subjectUserId: '', actorUserId: '', kind: '', from: '', to: '', page: 1 };
    setDraft(next);
    push(next, 0);
  };

  const columns: Column<AuditRow>[] = [
    {
      key: 'when',
      header: t('colWhen'),
      cell: r => (
        <span className="tabular">{f.dateTime(r.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>
      ),
    },
    {
      key: 'staff',
      header: t('colStaff'),
      cell: r => (
        <span className="flex min-w-0 flex-col text-left">
          <span className="truncate font-medium">{r.actorUsername || t('unknown')}</span>
          <span className="text-muted-foreground truncate font-mono text-xs">{r.actorUserId}</span>
        </span>
      ),
    },
    {
      key: 'customer',
      header: t('colCustomer'),
      // an unknown or malformed id arrives as 'ref:<hex>': nothing to link to
      cell: r =>
        r.subjectUserId && !r.subjectUserId.startsWith('ref:') ? (
          <Link
            href={`/users/${r.subjectUserId}`}
            className="font-mono text-xs break-all underline-offset-2 hover:underline"
          >
            {r.subjectUserId}
          </Link>
        ) : r.subjectUserId ? (
          <span className="text-muted-foreground font-mono text-xs break-all">{r.subjectUserId}</span>
        ) : (
          <span className="text-muted-foreground">{t('unknown')}</span>
        ),
    },
    {
      key: 'kind',
      header: t('colKind'),
      cell: r => (
        <span className="flex min-w-0 flex-col text-left">
          <span className="font-medium">{r.kind === 'Unknown' ? t('unknown') : t(`kind.${r.kind}`)}</span>
          {r.withdrawalId || r.bookingId ? (
            <span className="text-muted-foreground truncate font-mono text-xs">{r.withdrawalId ?? r.bookingId}</span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'outcome',
      header: t('colOutcome'),
      cell: r => <StatusBadge tone={OUTCOME_TONE[r.outcome]}>{t(`outcome.${r.outcome}`)}</StatusBadge>,
    },
    {
      key: 'reason',
      header: t('colReason'),
      // zinc sends a reason CODE, never free text; an unknown code shows as it came
      cell: r => (
        <span className="break-words">
          {r.reason ? (t.has(`reasonCodes.${r.reason}`) ? t(`reasonCodes.${r.reason}`) : r.reason) : '—'}
        </span>
      ),
    },
  ];

  const clearButton = (
    <Button type="button" variant="ghost" className="min-h-11" onClick={clear}>
      <X aria-hidden="true" />
      {t('clearFilters')}
    </Button>
  );

  return (
    <>
      <form
        role="search"
        onSubmit={e => {
          e.preventDefault();
          push(draft, 0);
        }}
        className="surface grid grid-cols-1 gap-3 p-4 md:grid-cols-4"
      >
        {(
          [
            ['subjectUserId', 'filterCustomer', 'text'],
            ['actorUserId', 'filterStaff', 'text'],
            ['from', 'filterFrom', 'date'],
            ['to', 'filterTo', 'date'],
          ] as const
        ).map(([key, label, type]) => (
          <div key={key} className="flex flex-col gap-1.5">
            <Label htmlFor={`audit-${key}`}>{t(label)}</Label>
            <Input
              id={`audit-${key}`}
              name={key}
              type={type}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-11"
              value={draft[key]}
              onChange={e => update(key, e.target.value, type === 'date' ? 0 : DEBOUNCE_MS)}
            />
          </div>
        ))}
      </form>

      <nav aria-label={t('colKind')} className="flex flex-wrap gap-2" data-testid="audit-kinds">
        {(['', ...AUDIT_KINDS] as const).map(k => (
          <Button
            key={k || 'all'}
            asChild
            variant={filters.kind === k ? 'default' : 'outline'}
            className="h-11 rounded-full"
          >
            <Link
              href={auditHref({ ...filters, kind: k, page: 1 })}
              aria-current={filters.kind === k ? 'true' : undefined}
            >
              {k ? t(`kind.${k}`) : t('kindAll')}
            </Link>
          </Button>
        ))}
      </nav>

      <div aria-busy={pending} className={pending ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
        {rows.length === 0 ? (
          <>
            <EmptyState
              icon={ShieldCheck}
              title={filtering ? t('emptyFilteredTitle') : t('emptyTitle')}
              body={filtering ? t('emptyFilteredBody') : t('emptyBody')}
              action={filtering ? clearButton : undefined}
            />
            {filters.page > 1 ? (
              <Button asChild variant="outline" className="mt-3 h-11">
                <Link href={auditHref({ ...filters, page: 1 })}>{t('backToFirst')}</Link>
              </Button>
            ) : null}
          </>
        ) : (
          <DataTable
            stickyHead
            rows={rows}
            columns={columns}
            rowKey={r => r.id}
            caption={t('title')}
            footer={
              <>
                <Pagination
                  page={filters.page}
                  totalPages={null}
                  total={null}
                  hasMore={filters.page * pageSize < total}
                  hrefFor={p => auditHref({ ...filters, page: p })}
                />
                {filtering ? clearButton : null}
              </>
            }
          />
        )}
      </div>
      <p className="text-muted-foreground max-w-prose text-xs">{t('footnote')}</p>
    </>
  );
}
