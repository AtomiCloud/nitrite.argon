import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { CostPolicyPrincipalRes, CostPrincipalRes, PrioritySettingsRes } from '@/lib/api/core/data-contracts';
import { callApi, type ProblemDetails } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';

export type CostsData =
  | {
      ok: true;
      costs: CostPrincipalRes[];
      policies: CostPolicyPrincipalRes[];
      priority: PrioritySettingsRes;
      timesJToW: string[];
      timesWToJ: string[];
    }
  | { ok: false; problem: ProblemDetails };

/** Port of argon routes/costs/+page.ts: five zinc reads in parallel, first failure wins. */
export async function loadCosts(accessToken: string): Promise<CostsData> {
  const t = await getTranslations('errors.load');
  const api = zincApi(accessToken);
  const [costs, policies, priority, jToW, wToJ] = await Promise.all([
    callApi(() => api.vCostDetail('1'), t('costs')),
    callApi(() => api.vCostPoliciesDetail('1'), t('policies')),
    callApi(() => api.vBookingPrioritySettingsDetail('1'), t('priority')),
    callApi(() => api.vTimingDetail('JToW', '1'), t('timing')),
    callApi(() => api.vTimingDetail('WToJ', '1'), t('timing')),
  ]);
  if (!costs.ok) return { ok: false, problem: costs.problem };
  if (!policies.ok) return { ok: false, problem: policies.problem };
  if (!priority.ok) return { ok: false, problem: priority.problem };
  if (!jToW.ok) return { ok: false, problem: jToW.problem };
  if (!wToJ.ok) return { ok: false, problem: wToJ.problem };
  return {
    ok: true,
    costs: costs.data,
    policies: policies.data,
    priority: priority.data,
    timesJToW: jToW.data.principal.timings ?? [],
    timesWToJ: wToJ.data.principal.timings ?? [],
  };
}
