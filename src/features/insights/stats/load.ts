import 'server-only';
import { zincApi } from '@/lib/api/server';
import { callApi } from '@/lib/api/problem';
import { singaporeToday } from '@/lib/time/singapore';
import { defaultStart, wireDate } from './query';

export async function loadStats(accessToken: string) {
  const result = await callApi(() => zincApi(accessToken).vMilestoneList('1'), 'Failed to load milestones');
  const milestones = result.ok ? result.data : [];
  const today = singaporeToday();
  return {
    milestones,
    defaults: { from: defaultStart(milestones, today), to: wireDate(today) },
    travelDefaults: { from: wireDate(today), to: wireDate(today.add({ days: 30 })) },
    milestoneProblem: result.ok ? null : result.problem,
  };
}
