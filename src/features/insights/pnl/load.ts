import 'server-only';
import { getTranslations } from 'next-intl/server';
import { zincApi } from '@/lib/api/server';
import { callApi } from '@/lib/api/problem';
export async function loadPnl(token: string, from: string, to: string) {
  const t = await getTranslations('pnl');
  const api = zincApi(token);
  const range = { After: from, Before: to };
  const [terminal, cash] = await Promise.all([
    callApi(() => api.vBookingPnlTerminalDetail('1', range), t('earned.loadError')),
    callApi(() => api.vBookingAnalysisPnlDetail('1', range), t('cash.loadError')),
  ]);
  return { terminal, cash };
}
