import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { FeeChangeRes, FeeRes, WithdrawalSettingsRes } from '@/lib/api/core/data-contracts';
import { callApi } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { FEE_TYPES, type FeeType } from './fee';

export interface FeeSectionData {
  /** null = failed to load (see feeFailed) */
  fee: FeeRes | null;
  feeFailed: boolean;
  queue: FeeChangeRes[];
  queueFailed: boolean;
}

export interface FeesData {
  types: Record<FeeType, FeeSectionData>;
  settings: WithdrawalSettingsRes | null;
  settingsFailed: boolean;
}

/** Current fee + upcoming queue per type, plus withdrawal settings, all server-side (version 1.0). */
export async function loadFees(accessToken: string): Promise<FeesData> {
  const tf = await getTranslations('fees');
  const api = zincApi(accessToken);

  const perType = await Promise.all(
    FEE_TYPES.map(async type => {
      const [fee, queue] = await Promise.all([
        callApi(() => api.vFeeDetail(type, '1.0'), tf('section.loadFailed')),
        callApi(() => api.vFeeUpcomingDetail(type, '1.0'), tf('queue.loadFailed')),
      ]);
      const section: FeeSectionData = {
        fee: fee.ok ? fee.data : null,
        feeFailed: !fee.ok,
        queue: queue.ok ? queue.data : [],
        queueFailed: !queue.ok,
      };
      return [type, section] as const;
    }),
  );
  const settings = await callApi(
    () => api.vWithdrawalSettingsCurrentDetail('1.0'),
    tf('withdrawalSettings.loadFailed'),
  );

  return {
    types: Object.fromEntries(perType) as Record<FeeType, FeeSectionData>,
    settings: settings.ok ? settings.data : null,
    settingsFailed: !settings.ok,
  };
}
