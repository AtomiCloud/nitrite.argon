import type { PayNowOrder, PayNowProfile, PayNowStatus } from './model';

/** zinc wire shapes (PayNowOrderRes, the profile), read defensively: only this adapter sees them. */
export type WireOrder = {
  orderId?: string;
  status?: string;
  bookingIds?: string[] | null;
  lineCount?: number;
  total?: string;
  currency?: string;
  expiresAt?: string | null;
  qrCode?: string | null;
  qrPageUrl?: string | null;
  payee?: { legalName?: string; phone?: string } | null;
};
export type WireProfile = { legalName?: string; phone?: string; masked?: boolean };

const STATUSES: readonly PayNowStatus[] = [
  'AwaitingPayment',
  'Paid',
  'Expired',
  'Cancelled',
  'LatePaid',
  'RequireManualIntervention',
];

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

/** null when the body is not an order (no id): the caller treats that as an unknown outcome, never a success. */
export function toOrder(r: WireOrder | null | undefined): PayNowOrder | null {
  const orderId = text(r?.orderId);
  if (r == null || orderId == null) return null;
  const total = text(r.total) ?? '';
  const n = Number(total);
  const at = r.expiresAt ? Date.parse(r.expiresAt) : NaN;
  const status = STATUSES.find(s => s === r.status) ?? 'Unknown';
  return {
    orderId,
    status,
    bookingIds: (r.bookingIds ?? []).filter((x): x is string => typeof x === 'string' && x !== ''),
    lineCount: r.lineCount ?? 0,
    total,
    totalAmount: Number.isFinite(n) ? n : 0,
    currency: text(r.currency) ?? 'SGD',
    expiresAt: Number.isFinite(at) ? at : null,
    // a QR only means something while the order waits for payment
    qrCode: status === 'AwaitingPayment' ? text(r.qrCode) : null,
    qrPageUrl: text(r.qrPageUrl),
    payee:
      r.payee && text(r.payee.legalName) && text(r.payee.phone)
        ? { legalName: r.payee.legalName as string, phone: r.payee.phone as string }
        : null,
  };
}

export function toProfile(r: WireProfile | null | undefined): PayNowProfile | null {
  const legalName = text(r?.legalName);
  const phone = text(r?.phone);
  return legalName && phone ? { legalName, phone } : null;
}
