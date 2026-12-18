import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { PiiAuditQuery } from '@/lib/api/core/data-contracts';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import type { AuditFilters } from './audit-query';
import { dayRange } from './audit-query';
import { toAuditPage, type AuditPage } from './model';

/** The PII access log (admin only): newest first, one page. Empty filters are omitted. */
export async function loadAudit(accessToken: string, filters: AuditFilters): Promise<ApiResult<AuditPage>> {
  const t = await getTranslations('adminOps.pii.log');
  const query: PiiAuditQuery = { page: filters.page };
  if (filters.subjectUserId) query.subjectUserId = filters.subjectUserId;
  if (filters.actorUserId) query.actorUserId = filters.actorUserId;
  if (filters.kind) query.kind = filters.kind;
  const { from, to } = dayRange(filters.from, filters.to);
  if (from) query.from = from;
  if (to) query.to = to;
  const r = await callApi(() => zincApi(accessToken).vAdminPiiAuditList('1', query), t('loadFailed'));
  return r.ok ? { ok: true, data: toAuditPage(r.data) } : r;
}
