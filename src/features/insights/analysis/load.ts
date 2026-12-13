import 'server-only';
import { callApi } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { singaporeToday } from '@/lib/time/singapore';
import { wireDate } from '../stats/query';

export async function loadAnalysis(accessToken: string) {
  const today = singaporeToday();
  const fx = await callApi(() => zincApi(accessToken).vBookingKtmbFxDetail('1'), 'Failed to load the MYR→SGD FX rate');
  return { defaults: { from: wireDate(today.subtract({ days: 30 })), to: wireDate(today) }, fx };
}
