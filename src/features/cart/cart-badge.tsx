'use client';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { useCart } from './use-cart';

/** How many trips are in the cart, as a small round count on the cart link; nothing while it is empty. */
export function CartBadge({ userId, className }: { userId: string; className?: string }) {
  const t = useTranslations('cart');
  const { lines, ready } = useCart(userId);
  if (!ready || lines.length === 0) return null;
  return (
    <span
      className={cn(
        'bg-catch text-catch-foreground border-ink tabular absolute -top-1 -right-2 flex min-w-5 items-center justify-center rounded-full border-2 px-1 text-[11px] leading-4 font-extrabold',
        className,
      )}
      data-testid="cart-badge"
    >
      {lines.length}
      <span className="sr-only"> {t('trips', { count: lines.length })}</span>
    </span>
  );
}
