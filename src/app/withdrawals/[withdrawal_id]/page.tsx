import { requireViewer } from '@/lib/auth/viewer';
import { requireFeature } from '@/features/cards/gateway';
import { ProblemState } from '@/components/problem-state';
import { loadWithdrawal } from '@/features/money/load';
import { WithdrawalView } from '@/features/money/withdrawals-view';
export default async function Page({ params }: { params: Promise<{ withdrawal_id: string }> }) {
  const { withdrawal_id } = await params;
  const viewer = await requireViewer(`/withdrawals/${encodeURIComponent(withdrawal_id)}`);
  await requireFeature(viewer, f => f.walletWithdrawal);
  const result = await loadWithdrawal(
    viewer.session.accessToken,
    withdrawal_id,
    viewer.isAdmin ? undefined : (viewer.user.principal.id ?? viewer.session.userId),
  );
  return result.ok ? (
    <WithdrawalView withdrawal={result.data} admin={viewer.isAdmin} />
  ) : (
    <ProblemState problem={result.problem} />
  );
}
