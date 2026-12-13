import { requireAdmin } from '@/lib/auth/viewer';
import { loadStats } from '@/features/insights/stats/load';
import { StatsView } from '@/features/insights/stats/stats-view';

export default async function StatsPage() {
  const viewer = await requireAdmin('/stats');
  const data = await loadStats(viewer.session.accessToken);
  return <StatsView data={data} />;
}
