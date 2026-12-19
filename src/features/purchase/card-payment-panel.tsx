'use client';
import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { CardBrand, MaskedNumber } from '@/features/cards/card-brand';
import { CardEntryPanel } from '@/features/cards/card-entry-panel';
import { brandLabel, expiryLabel } from '@/features/cards/display';
import type { SavedCard } from '@/features/cards/model';
import type { useCardSave } from '@/features/cards/use-card-save';

/**
 * The card step of a checkout: the card on file (or the prompt to add one), the declined and expiring warnings, and
 * the save-a-card flow. The single-trip checkout and the cart render this same panel, so the card rules and the
 * words never drift apart. The state (card, errors, the save flow) stays with the caller.
 */
export function CardPaymentPanel({
  sectionRef,
  ids,
  onFile,
  cardDeclined,
  cardExpiring,
  reactivating,
  onReactivate,
  cardSave,
  cardError,
  onBegin,
}: {
  sectionRef?: React.Ref<HTMLElement>;
  ids: string;
  onFile: SavedCard | null;
  cardDeclined: boolean;
  cardExpiring: boolean;
  reactivating: boolean;
  onReactivate: () => void;
  cardSave: ReturnType<typeof useCardSave>;
  cardError: string;
  /** start saving / replacing the card (the caller clears its own error and sends the customer to Airwallex) */
  onBegin: () => void;
}) {
  const t = useTranslations('bookings.purchase');
  const tc = useTranslations('cards');
  const tx = useTranslations('purchaseFlow');
  return (
    <section
      ref={sectionRef}
      aria-labelledby={`${ids}-card`}
      className="surface flex flex-col gap-3 p-5"
      data-testid="card-payment"
    >
      <h2 id={`${ids}-card`} className="border-catch border-l-4 pl-3 text-xl font-extrabold">
        {t('payHow')}
      </h2>

      {cardDeclined && onFile ? (
        <div
          role="alert"
          data-testid="checkout-card-declined"
          className="bg-danger-soft text-danger-soft-foreground flex flex-col gap-2 rounded-xl p-3 text-sm font-medium"
        >
          <p>{t('cardDeclined')}</p>
          {onFile.canReactivate ? (
            <Button
              size="sm"
              variant="outline"
              className="bg-card text-foreground w-fit"
              loading={reactivating}
              loadingLabel={tc('invalid.reactivating')}
              onClick={onReactivate}
            >
              {tc('invalid.reactivate')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {cardExpiring ? (
        <p
          role="alert"
          data-testid="checkout-card-expiring"
          className="bg-danger-soft text-danger-soft-foreground rounded-xl p-3 text-sm font-medium"
        >
          {t('cardExpiresBeforeTrip')}
        </p>
      ) : null}

      {onFile ? (
        <div
          className="bg-secondary flex items-center gap-3 rounded-xl py-1.5 pr-1.5 pl-3"
          data-testid="checkout-card"
          role="group"
          aria-label={tx('cardRowLabel')}
        >
          <CardBrand brand={onFile.brand} />
          <span className="flex min-w-0 flex-1 flex-col text-sm font-medium">
            <span className="truncate">
              {brandLabel(onFile.brand) ?? tc('card.fallbackBrand')} <MaskedNumber last4={onFile.last4} />
            </span>
            {expiryLabel(onFile.expMonth, onFile.expYear) ? (
              <span className="text-muted-foreground text-xs font-normal">
                {tc('card.expires', { date: expiryLabel(onFile.expMonth, onFile.expYear) ?? '' })}
              </span>
            ) : null}
          </span>
          {cardSave.phase === 'idle' ? (
            <Button
              size="sm"
              variant="ghost"
              className="h-11 shrink-0 md:h-9"
              aria-label={t('changeCard')}
              onClick={onBegin}
              data-testid="checkout-add-card"
            >
              {tx('change')}
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm" data-testid="checkout-card-needed">
          {t('cardNeeded')}
        </p>
      )}

      <CardEntryPanel save={cardSave} bare />

      {cardSave.phase === 'idle' && onFile == null ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="catch" onClick={onBegin} data-testid="checkout-add-card">
            {tc('actions.add')}
          </Button>
        </div>
      ) : null}

      {cardSave.error || cardError ? (
        <p role="alert" className="text-destructive text-sm" data-testid="checkout-card-error">
          {cardSave.error || cardError}
        </p>
      ) : null}

      <p className="flex items-start gap-1.5 text-sm font-semibold" data-testid="nothing-charged-now">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {t('cardNothingNow')}
      </p>
      <p className="text-muted-foreground text-xs">{t('cardWhen')}</p>
    </section>
  );
}
