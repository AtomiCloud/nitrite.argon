import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PayNowOrderView } from '@/features/paynow/order-view';
import { requireViewer } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('paynow.order');
  return { title: t('title') };
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The QR page of one PayNow order: zinc answers for the signed-in customer only, so another's id is "not found". */
export default async function PayNowOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  if (!ID.test(orderId)) notFound();
  const viewer = await requireViewer(`/paynow/${orderId}`);
  const userId = viewer.user.principal.id ?? viewer.session.userId;
  return <PayNowOrderView userId={userId} orderId={orderId} />;
}
