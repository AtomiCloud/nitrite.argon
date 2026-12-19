'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useHeldOrders } from '@/features/cart/use-held';
import { startNavProgress } from '@/lib/loading';

/**
 * "A PayNow payment is waiting": shown wherever the customer can pay, for every order started here that has not been
 * seen paid, expired or cancelled. Leaving the QR page (or losing the tab) never strands an order: this is the way back.
 */
export function PayNowResumeBanner({ userId }: { userId: string }) {
  const t = useTranslations('paynow.resume');
  const orders = useHeldOrders(userId);
  if (orders.length === 0) return null;
  return (
    <section
      role="status"
      className="bg-warning-soft text-warning-soft-foreground mb-4 flex flex-col gap-2 rounded-xl p-4 text-sm"
      data-testid="paynow-resume"
    >
      <p className="font-semibold">{t('title')}</p>
      <p>{t('body')}</p>
      <Button asChild size="sm" className="w-fit">
        <Link href={`/paynow/${encodeURIComponent(orders[0] as string)}`} onClick={startNavProgress}>
          {t('cta')}
        </Link>
      </Button>
    </section>
  );
}
