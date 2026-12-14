import { requireViewer } from '@/lib/auth/viewer';
import { requireFeature } from '@/features/cards/gateway';
import { airwallexEnv } from '@/lib/env.server';
import { sdkEnv } from '@/lib/env.shared';
import { loadFees } from '@/features/money/load';
import { DepositView } from '@/features/money/deposit-view';
export default async function Page() {
  const viewer = await requireViewer('/wallets/deposit');
  await requireFeature({ isAdmin: false }, f => f.walletTopUp);
  const fees = await loadFees(viewer.session.accessToken);
  const baseUrl = (process.env.APP_BASE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  return (
    <DepositView
      wallet={viewer.user.wallet}
      userId={viewer.user.principal.id ?? viewer.session.userId}
      fees={fees}
      baseUrl={baseUrl}
      airwallexEnv={sdkEnv(airwallexEnv())}
    />
  );
}
