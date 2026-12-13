import { requireAdmin } from '@/lib/auth/viewer';
import { loadAnalysis } from '@/features/insights/analysis/load';
import { AnalysisView } from '@/features/insights/analysis/analysis-view';

export default async function AnalysisPage() {
  const viewer = await requireAdmin('/analysis');
  const data = await loadAnalysis(viewer.session.accessToken);
  return <AnalysisView data={data} />;
}
