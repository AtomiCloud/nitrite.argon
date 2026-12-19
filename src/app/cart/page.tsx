import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { paymentFeatures, zincCardGateway } from '@/features/cards/gateway';
import { CartView } from '@/features/cart/cart-view';
import { cartMethods } from '@/features/cart/methods';
import { zincPurchaseGateway } from '@/features/purchase/gateway';
import { multiSlotOffer } from '@/features/multislot/times';
import { renderStamp } from '@/features/purchase/load';
import { requireViewer } from '@/lib/auth/viewer';
import { airwallexEnv } from '@/lib/env.server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('cart');
  return { title: t('title') };
}

export default async function CartPage() {
  const [viewer, features, t] = await Promise.all([
    requireViewer('/cart'),
    paymentFeatures(),
    getTranslations('errors.load'),
  ]);
  // the cart exists only while zinc accepts several trips in one payment; otherwise it is a page that does not exist
  const methods = cartMethods(features);
  if (methods.initial == null) notFound();

  const userId = viewer.user.principal.id ?? viewer.session.userId;
  const [saved, passengers] = await Promise.all([
    methods.card
      ? zincCardGateway(viewer.session.accessToken, 'Card unavailable').current()
      : Promise.resolve({ ok: true as const, data: null }),
    zincPurchaseGateway(viewer.session.accessToken, {
      passengers: t('passengers'),
      cost: t('cost'),
      priority: t('priority'),
      schedule: t('schedule'),
    }).passengers(userId),
  ]);

  return (
    <CartView
      userId={userId}
      methods={methods}
      passengers={passengers.ok ? passengers.data : []}
      card={saved.ok ? saved.data : null}
      airwallexEnv={airwallexEnv()}
      loadedAt={renderStamp()}
      multiSlot={multiSlotOffer(features)}
    />
  );
}
