import type { ApiResult } from '@/lib/api/problem';
import {
  NO_FEATURES,
  type ReactivationPreview,
  type CardSetup,
  type CardStatus,
  type PaymentFeatures,
  type SavedCard,
} from './model';

/** zinc wire shapes (CardController / PaymentFeaturesRes), read defensively: only these adapters see them. */
export type WireCard = {
  id?: string;
  status?: string;
  brand?: string | null;
  last4?: string | null;
  expMonth?: number | null;
  expYear?: number | null;
  invalidReason?: string | null;
  canReactivate?: boolean;
};
export type WireSetup = {
  setupId?: string;
  customerId?: string;
  intentId?: string;
  clientSecret?: string;
  currency?: string;
  countryCode?: string;
};
export type WireFeatures = {
  cardEnabled?: boolean;
  walletTopUp?: boolean;
  walletWithdrawal?: boolean;
  walletPurchase?: boolean;
  cardBookings?: boolean;
  multiTripSubmit?: boolean;
  maxLinesPerSubmit?: number;
  payNowEnabled?: boolean;
  payNowBookings?: boolean;
  multiSlot?: boolean;
  partyTogether?: boolean;
  maxSlotsPerLine?: number;
};

const STATUSES: readonly CardStatus[] = ['Pending', 'Active', 'Invalid', 'Removed'];

export function toCardStatus(status: string | undefined): CardStatus {
  return STATUSES.find(s => s === status) ?? 'Unknown';
}

export function toSavedCard(r: WireCard): SavedCard {
  return {
    id: r.id ?? '',
    status: toCardStatus(r.status),
    brand: r.brand ?? null,
    last4: r.last4 ?? null,
    expMonth: r.expMonth ?? null,
    expYear: r.expYear ?? null,
    invalidReason: r.invalidReason?.trim() ? r.invalidReason : null,
    canReactivate: r.canReactivate === true,
  };
}

export function toCardSetup(r: WireSetup): CardSetup {
  return {
    setupId: r.setupId ?? '',
    customerId: r.customerId ?? '',
    intentId: r.intentId ?? '',
    clientSecret: r.clientSecret ?? '',
    currency: r.currency ?? 'SGD',
    countryCode: r.countryCode ?? 'SG',
  };
}

export function toPaymentFeatures(r: WireFeatures): PaymentFeatures {
  // zinc sends maxSlotsPerLine as 0 while multi-time is off; a flag with no room for an extra time is off too
  const max = Number.isInteger(r.maxSlotsPerLine) ? Math.min(3, Math.max(0, r.maxSlotsPerLine as number)) : 0;
  const multiSlot = r.multiSlot === true && max >= 2;
  return {
    card: r.cardEnabled === true,
    cardBookings: r.cardBookings === true,
    walletTopUp: r.walletTopUp === true,
    walletWithdrawal: r.walletWithdrawal === true,
    walletPurchase: r.walletPurchase === true,
    multiTripSubmit: r.multiTripSubmit === true,
    maxLinesPerSubmit:
      r.multiTripSubmit === true && Number.isInteger(r.maxLinesPerSubmit)
        ? Math.min(10, Math.max(1, r.maxLinesPerSubmit as number))
        : 0,
    payNowBookings: r.payNowBookings === true,
    multiSlot,
    partyTogether: multiSlot && r.partyTogether === true,
    maxSlotsPerLine: multiSlot ? max : 0,
  };
}

export { NO_FEATURES };

export async function mapped<A, B>(result: Promise<ApiResult<A>>, f: (a: A) => B): Promise<ApiResult<B>> {
  const r = await result;
  return r.ok ? { ok: true, data: f(r.data) } : r;
}

/** zinc's CardTokenPreviewRes (GET Card/reactivate/preview). */
export type WirePreview = {
  brand?: string | null;
  last4?: string | null;
  expMonth?: number | null;
  expYear?: number | null;
};

export function toReactivationPreview(r: WirePreview): ReactivationPreview {
  return { brand: r.brand ?? null, last4: r.last4 ?? null, expMonth: r.expMonth ?? null, expYear: r.expYear ?? null };
}
