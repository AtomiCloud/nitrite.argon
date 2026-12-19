import { cartMethods } from '@/features/cart/methods';
import { PayNowResumeBanner } from '@/features/paynow/resume-banner';
import { paymentOptions } from '@/features/purchase/payment-options';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ProblemState } from '@/components/problem-state';
import { paymentFeatures, zincCardGateway } from '@/features/cards/gateway';
import { requireViewer } from '@/lib/auth/viewer';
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
  // card-only fork: the card is the way to pay unless zinc still has the wallet on (or an admin buys for a user)
  const options = paymentOptions({ features, isAdmin: viewer.isAdmin, forSelf: query.userId === ownUserId });
  // several trips in one payment (the cart): only when zinc accepts it, and only for the signed-in user's own booking
  const cart =
    query.userId === ownUserId && cartMethods(features).initial != null
      ? { userId: ownUserId, max: features.maxLinesPerSubmit }
      : null;
  // the checkout data and the saved card are independent: one round trip to zinc, not two in a row
  const [data, saved] = await Promise.all([
    loadPurchase(viewer.session.accessToken, query, { isAdmin: viewer.isAdmin, ownUserId }),
    options.card
      ? zincCardGateway(viewer.session.accessToken, 'Card unavailable').current()
      : Promise.resolve({ ok: true as const, data: null }),
  ]);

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
          wallet={viewer.user.wallet?.usable ?? 0}
          canDeposit={features.walletTopUp}
          options={options}
          cart={cart}
          card={saved.ok ? saved.data : null}
          airwallexEnv={airwallexEnv()}
          loadedAt={renderStamp()}
        />
      ) : (
        <>
          {/* a failed checkout load must not hide the way back to a payment already started */}
          {query.userId === ownUserId ? (
            <div className="mx-auto w-full max-w-3xl px-4 pt-4">
              <PayNowResumeBanner userId={ownUserId} />
            </div>
          ) : null}
          <ProblemState problem={data.problem} />
        </>
      )}
    </>
  );
}
