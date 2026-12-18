import { one, type SearchParams } from '@/lib/search-params';
import type { AuditKind } from './model';

export const AUDIT_KINDS: readonly AuditKind[] = ['UsernameReveal', 'ManualPayout', 'BookingAccess', 'TicketRepair'];

/** Everything in the /pii-access-log query string. Empty string = not filtered. */
export interface AuditFilters {
  /** the customer whose details were revealed (user id) */
  subjectUserId: string;
  /** the staff member who asked (user id) */
  actorUserId: string;
  /** which door was used, '' = all */
  kind: '' | AuditKind;
  /** yyyy-MM-dd (SGT) or '' */
  from: string;
  to: string;
  /** 1-based; invalid or <= 0 -> 1 */
  page: number;
}

export const EMPTY_AUDIT_FILTERS: AuditFilters = {
  subjectUserId: '',
  actorUserId: '',
  kind: '',
  from: '',
  to: '',
  page: 1,
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function parseAuditFilters(sp: Awaited<SearchParams>): AuditFilters {
  const page = Number.parseInt(one(sp.page) ?? '', 10);
  const day = (v: string | null) => (v && DAY.test(v) ? v : '');
  return {
    subjectUserId: (one(sp.subjectUserId) ?? '').trim(),
    actorUserId: (one(sp.actorUserId) ?? '').trim(),
    kind: AUDIT_KINDS.find(k => k === one(sp.kind)) ?? '',
    from: day(one(sp.from)),
    to: day(one(sp.to)),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** `/pii-access-log?...` for these filters; empty values and page 1 are omitted. */
export function auditHref(f: AuditFilters): string {
  const p = new URLSearchParams();
  if (f.subjectUserId) p.set('subjectUserId', f.subjectUserId);
  if (f.actorUserId) p.set('actorUserId', f.actorUserId);
  if (f.kind) p.set('kind', f.kind);
  if (f.from) p.set('from', f.from);
  if (f.to) p.set('to', f.to);
  if (f.page > 1) p.set('page', String(f.page));
  const s = p.toString();
  return s ? `/pii-access-log?${s}` : '/pii-access-log';
}

const SGT_MS = 8 * 3600_000;

/**
 * The picked days (SGT) as zinc's window, in UTC: `from` inclusive = the start of that day, `to` EXCLUSIVE = the
 * start of the day after the picked one, so picking the same day twice shows that whole day.
 */
export function dayRange(from: string, to: string): { from?: string; to?: string } {
  const start = (day: string, plusDays: number) =>
    new Date(Date.parse(`${day}T00:00:00Z`) - SGT_MS + plusDays * 86_400_000).toISOString();
  return { from: DAY.test(from) ? start(from, 0) : undefined, to: DAY.test(to) ? start(to, 1) : undefined };
}
