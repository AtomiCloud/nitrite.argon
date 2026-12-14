import { requireViewer } from '@/lib/auth/viewer';
import { requireFeature } from '@/features/cards/gateway';
import { DepositResult } from '@/features/money/deposit-view';
export default async function Page() {
  const viewer = await requireViewer('/wallets/deposit/success');
  await requireFeature(viewer, f => f.walletTopUp);
  return <DepositResult status="success" wallet={viewer.user.wallet} />;
}
