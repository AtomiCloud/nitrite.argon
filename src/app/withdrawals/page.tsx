import { requireViewer } from '@/lib/auth/viewer';
import { requireFeature } from '@/features/cards/gateway';
import { one, type SearchParams } from '@/lib/search-params';
import { ProblemState } from '@/components/problem-state';
import { loadWithdrawals } from '@/features/money/load';
import { WithdrawalsView } from '@/features/money/withdrawals-view';
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireViewer('/withdrawals');
  // admins keep the queue to finish withdrawals already in flight
  await requireFeature(viewer, f => f.walletWithdrawal);
  const sp = await searchParams;
  const userId = viewer.user.principal.id ?? viewer.session.userId;
  const q = new URLSearchParams();
  for (const key of ['id', 'userId', 'completerId', 'min', 'max', 'status', 'before', 'after']) {
    const value = one(sp[key]);
    if (value?.trim()) q.set(key, value.trim());
  }
  if (!viewer.isAdmin) q.set('userId', userId);
  const result = await loadWithdrawals(viewer.session.accessToken, q.toString());
  return result.ok ? (
    <WithdrawalsView
      rows={result.data}
      admin={viewer.isAdmin}
      owner={viewer.session.roles.some(r => r.toLowerCase() === 'owner')}
      userId={userId}
      wallet={viewer.user.wallet}
    />
  ) : (
    <ProblemState problem={result.problem} />
  );
}
