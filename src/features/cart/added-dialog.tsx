'use client';
import { CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { startNavProgress } from '@/lib/loading';

/** After "Add to cart": where the trip went, and the two ways on (view the cart, or add another trip). */
export function AddedToCartDialog({
  count,
  onClose,
  anotherHref,
}: {
  /** how many trips are in the cart now; null keeps the dialog closed */
  count: number | null;
  onClose: () => void;
  anotherHref: string;
}) {
  const t = useTranslations('cart.add');
  return (
    <Dialog open={count != null} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-sm" data-testid="cart-added">
        <DialogHeader>
          <CircleCheck className="text-success size-10" aria-hidden="true" />
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription data-testid="cart-added-body">{t('body', { count: count ?? 0 })}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:flex-col-reverse">
          <Button asChild size="lg" variant="outline" className="w-full">
            <Link href={anotherHref} onClick={startNavProgress} data-testid="cart-add-another">
              {t('another')}
            </Link>
          </Button>
          <Button asChild size="lg" variant="catch" className="w-full">
            <Link href="/cart" onClick={startNavProgress} data-testid="cart-view">
              {t('viewCart')}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
