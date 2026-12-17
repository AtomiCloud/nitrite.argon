import { CreditCard } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/** The brands that have a mark in `public/brand/cards/<file>.svg`, keyed by what zinc sends (lower case). */
const MARKS: Record<string, { file: string; label: string }> = {
  visa: { file: 'visa', label: 'Visa' },
  mastercard: { file: 'mastercard', label: 'Mastercard' },
  master_card: { file: 'mastercard', label: 'Mastercard' },
  amex: { file: 'amex', label: 'American Express' },
  american_express: { file: 'amex', label: 'American Express' },
  unionpay: { file: 'unionpay', label: 'UnionPay' },
  union_pay: { file: 'unionpay', label: 'UnionPay' },
};

/** Which mark a brand has, or null (the generic card icon stands in). Exported for tests. */
export function brandMark(brand: string | null | undefined): { file: string; label: string } | null {
  const key = brand?.trim().toLowerCase().replace(/\s+/g, '_');
  return key ? (MARKS[key] ?? null) : null;
}

/**
 * The card's brand as a 32×20 mark (Mobbin refs: Shopify saved card badge, Gojek payment picker). A brand without a
 * mark, or no brand, falls back to a neutral card icon in the same box. The box is decorative: the brand name is
 * always printed next to it.
 */
export function CardBrand({ brand, className }: { brand: string | null | undefined; className?: string }) {
  const mark = brandMark(brand);
  return mark ? (
    <Image
      src={`/brand/cards/${mark.file}.svg`}
      alt=""
      width={32}
      height={20}
      unoptimized
      data-brand={mark.file}
      className={cn('h-5 w-8 shrink-0 rounded-[3px]', className)}
    />
  ) : (
    <span
      aria-hidden="true"
      data-brand="generic"
      className={cn(
        'bg-secondary text-muted-foreground border-border flex h-5 w-8 shrink-0 items-center justify-center rounded-[3px] border',
        className,
      )}
    >
      <CreditCard className="size-3.5" />
    </span>
  );
}

/** "•••• 4242": the dots are quiet, the last four carry the weight (Mobbin ref: Shopify). Reads as "•••• 4242". */
export function MaskedNumber({ last4, className }: { last4: string | null | undefined; className?: string }) {
  return (
    <span className={className}>
      <span className="text-muted-foreground tracking-widest" aria-hidden="true">
        ••••
      </span>{' '}
      {last4 ?? '••••'}
    </span>
  );
}
