import { requireViewer } from '@/lib/auth/viewer';
import { ProblemState } from '@/components/problem-state';
import { loadWallet } from '@/features/money/load';
import { WalletView } from '@/features/money/wallet-view';
export default async function Page({ params }: { params: Promise<{ wallet_id: string }> }) {
  const viewer = await requireViewer('/wallets');
  const { wallet_id } = await params;
  const result = await loadWallet(
    viewer.session.accessToken,
    wallet_id,
    viewer.isAdmin ? undefined : (viewer.user.principal.id ?? viewer.session.userId),
  );
  return result.ok ? (
    <WalletView wallet={result.data} admin={viewer.isAdmin} />
  ) : (
    <ProblemState problem={result.problem} />
  );
}
