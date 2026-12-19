import { paymentOptions } from '@/features/purchase/payment-options';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ProblemState } from '@/components/problem-state';
import { paymentFeatures, zincCardGateway } from '@/features/cards/gateway';
import { requireViewer } from '@/lib/auth/viewer';
import { loadUser } from '@/features/admin-ops/users/load';
import { airwallexEnv } from '@/lib/env.server';
import { one, type SearchParams } from '@/lib/search-params';
import { LivePricingRefresh } from '@/features/pricing/live-refresh';
import { Checkout } from '@/features/purchase/checkout';
import { loadPurchase, purchaseRedirect, renderStamp } from '@/features/purchase/load';
import type { Direction } from '@/features/schedules/query';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('flow');
  return { title: t('checkout') };
}

export default async function PurchasePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const raw = { date: one(sp.date), time: one(sp.time), direction: one(sp.direction) };
  const self = `/bookings/purchase?${new URLSearchParams(
    Object.entries({ ...raw, userId: one(sp.userId) }).filter((e): e is [string, string] => e[1] != null),
  )}`;

  const [viewer, features] = await Promise.all([requireViewer(self), paymentFeatures()]);
  const back = await purchaseRedirect(raw, viewer.session.accessToken);
  if (back) redirect(back);

  const ownUserId = viewer.user.principal.id ?? viewer.session.userId;
  const query = {
    date: raw.date!,
    time: raw.time!,
    direction: raw.direction as Direction,
    // argon: the purchase is for ?userId (admins may buy for a user); zinc authorizes it
    userId: one(sp.userId) || ownUserId,
  };
  // the card is the way to pay for yourself (never the wallet, even as admin); the wallet is only an admin's assisted
  // purchase for another user
  const forSelf = query.userId === ownUserId;
  const options = paymentOptions({ features, isAdmin: viewer.isAdmin, forSelf });
  // the checkout data, the saved card and (assisted purchase) the customer's wallet are independent: one round trip
  const [data, saved, customer] = await Promise.all([
    loadPurchase(viewer.session.accessToken, query, { isAdmin: viewer.isAdmin, ownUserId }),
    options.card
      ? zincCardGateway(viewer.session.accessToken, 'Card unavailable').current()
      : Promise.resolve({ ok: true as const, data: null }),
    // zinc books an assisted wallet purchase against the CUSTOMER's wallet, so the balance gate uses theirs
    options.wallet && !forSelf ? loadUser(viewer.session.accessToken, query.userId) : Promise.resolve(null),
  ]);
  const walletUsable = forSelf
    ? (viewer.user.wallet?.usable ?? 0)
    : customer?.ok
      ? (customer.data.wallet?.usable ?? 0)
      : 0;

  return (
    <>
      <LivePricingRefresh />
      {data.ok ? (
        <Checkout
          query={query}
          passengers={data.passengers}
          cost={data.cost}
          eligibility={data.eligibility}
          awaitingRelease={data.awaitingRelease}
          wallet={walletUsable}
          // a deposit funds the SIGNED-IN account, so it is never offered on an assisted purchase for someone else
          canDeposit={features.walletTopUp && forSelf}
          walletOwner={forSelf ? 'self' : 'customer'}
          options={options}
          card={saved.ok ? saved.data : null}
          airwallexEnv={airwallexEnv()}
          loadedAt={renderStamp()}
        />
      ) : (
        <ProblemState problem={data.problem} />
      )}
    </>
  );
}
