import { requireViewer } from '@/lib/auth/viewer';
import { loadFees } from '@/features/money/load';
import { DepositView } from '@/features/money/deposit-view';
export default async function Page() {
  const viewer = await requireViewer('/wallets/deposit');
  const fees = await loadFees(viewer.session.accessToken);
  const baseUrl = (process.env.APP_BASE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  return (
    <DepositView
      wallet={viewer.user.wallet}
      userId={viewer.user.principal.id ?? viewer.session.userId}
      fees={fees}
      baseUrl={baseUrl}
    />
  );
}
