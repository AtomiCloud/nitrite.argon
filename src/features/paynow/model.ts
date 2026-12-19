/**
 * Feature-owned PayNow models: plain TypeScript. zinc's wire shapes are read by mappers.ts only.
 * PayNow is paid up front: one QR pays for every booking of an order; what is not delivered is refunded by PayNow
 * transfer to the customer's own payout number (the profile).
 */

/** The statuses of a PayNow order (zinc Domain/PayNow/Order.cs). An unknown one is kept as `Unknown`. */
export type PayNowStatus =
  | 'AwaitingPayment'
  | 'Paid'
  | 'Expired'
  | 'Cancelled'
  | 'LatePaid'
  | 'RequireManualIntervention'
  | 'Unknown';

export interface PayNowOrder {
  orderId: string;
  status: PayNowStatus;
  bookingIds: string[];
  lineCount: number;
  /** zinc's total as text, whole cents ("18.00") */
  total: string;
  totalAmount: number;
  currency: string;
  /** when the QR stops working, in ms since the epoch; null when zinc sent nothing usable */
  expiresAt: number | null;
  /** the EMV payload to draw as a QR; set only while AwaitingPayment */
  qrCode: string | null;
  /** Airwallex's hosted QR page, the fallback link */
  qrPageUrl: string | null;
  payee: { legalName: string; phone: string } | null;
}

/** An order is over when nothing more will change it from the customer's side. */
export const isSettled = (s: PayNowStatus): boolean => s !== 'AwaitingPayment';

/** Where a refund goes: the legal name on the bank account and a Singapore mobile (as zinc normalised it). */
export interface PayNowProfile {
  legalName: string;
  /** +65XXXXXXXX */
  phone: string;
}
