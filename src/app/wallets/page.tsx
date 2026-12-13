import { requireAdmin } from '@/lib/auth/viewer';
import { ProblemState } from '@/components/problem-state';
import { one, type SearchParams } from '@/lib/search-params';
import { loadWallets } from '@/features/money/load';
import { WalletList } from '@/features/money/wallet-view';
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireAdmin('/wallets');
  const sp = await searchParams;
  const result = await loadWallets(viewer.session.accessToken, one(sp.search) ?? '');
  return result.ok ? <WalletList wallets={result.data} /> : <ProblemState problem={result.problem} />;
}
