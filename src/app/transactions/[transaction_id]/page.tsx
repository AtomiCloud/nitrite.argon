import { requireFeature } from '@/features/cards/gateway';
import { walletVisible } from '@/features/cards/model';
import { requireViewer } from '@/lib/auth/viewer';
import { ProblemState } from '@/components/problem-state';
import { loadTransaction } from '@/features/money/load';
import { TransactionView } from '@/features/money/transactions-view';
export default async function Page({ params }: { params: Promise<{ transaction_id: string }> }) {
  const { transaction_id } = await params;
  const viewer = await requireViewer(`/transactions/${encodeURIComponent(transaction_id)}`);
  await requireFeature(viewer, walletVisible);
  const result = await loadTransaction(
    viewer.session.accessToken,
    transaction_id,
    viewer.isAdmin ? undefined : (viewer.user.principal.id ?? viewer.session.userId),
  );
  return result.ok ? (
    <TransactionView transaction={result.data} admin={viewer.isAdmin} />
  ) : (
    <ProblemState problem={result.problem} />
  );
}
