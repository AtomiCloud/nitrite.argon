import { requireFeature } from '@/features/cards/gateway';
import { walletVisible } from '@/features/cards/model';
import { requireViewer } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { ProblemState } from '@/components/problem-state';
import { loadTransactions } from '@/features/money/load';
import { TransactionsView } from '@/features/money/transactions-view';
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireViewer('/transactions');
  await requireFeature(viewer, walletVisible);
  const sp = await searchParams;
  const filters: Record<string, string> = {};
  for (const key of ['search', 'userId', 'after', 'before', 'transactionType']) filters[key] = one(sp[key]) ?? '';
  if (!viewer.isAdmin) filters.userId = viewer.user.principal.id ?? viewer.session.userId;
  const result = await loadTransactions(viewer.session.accessToken, filters);
  return result.ok ? (
    <TransactionsView rows={result.data} admin={viewer.isAdmin} balance={viewer.user.wallet.usable} />
  ) : (
    <ProblemState problem={result.problem} />
  );
}
