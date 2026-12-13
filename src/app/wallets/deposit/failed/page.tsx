import { requireViewer } from '@/lib/auth/viewer';
import { DepositResult } from '@/features/money/deposit-view';
export default async function Page() {
  const viewer = await requireViewer('/wallets/deposit/failed');
  return <DepositResult status="failed" wallet={viewer.user.wallet} />;
}
