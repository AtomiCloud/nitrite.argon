import { requireViewer } from '@/lib/auth/viewer';
import { DepositResult } from '@/features/money/deposit-view';
export default async function Page() {
  const viewer = await requireViewer('/wallets/deposit/cancel');
  return <DepositResult status="cancel" wallet={viewer.user.wallet} />;
}
