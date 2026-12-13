import { requireAdmin } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { readRange } from '@/features/insights/query';
import { loadPnl } from '@/features/insights/pnl/load';
import { PnlView } from '@/features/insights/pnl/pnl-view';
export default async function PnlPage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireAdmin('/pnl');
  const sp = await searchParams;
  const range = readRange(one(sp.from), one(sp.to));
  const data = await loadPnl(viewer.session.accessToken, range.from, range.to);
  return <PnlView key={`${range.from}/${range.to}`} {...range} {...data} />;
}
