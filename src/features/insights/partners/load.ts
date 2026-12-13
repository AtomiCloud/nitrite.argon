import 'server-only';
import { getTranslations } from 'next-intl/server';
import { zincApi } from '@/lib/api/server';
import { callApi } from '@/lib/api/problem';
export async function loadPartners(token: string, selected: string, from: string, to: string) {
  const t = await getTranslations('partners');
  const api = zincApi(token);
  const partners = await callApi(() => api.vUserPartnersDetail('1'), t('loadError'));
  if (!partners.ok) return { ok: false as const, problem: partners.problem };
  const id = partners.data.some(p => p.id === selected) ? selected : '';
  const [candidates, pnl] = await Promise.all([
    callApi(() => api.vUserDetail('1', { Limit: 100 }), t('loadError')),
    id ? callApi(() => api.vUserPnlDetail(id, '1', { After: from, Before: to }), t('pnl.loadError')) : null,
  ]);
  return {
    ok: true as const,
    partners: partners.data,
    candidates: candidates.ok ? candidates.data : [],
    selected: id,
    pnl,
  };
}
