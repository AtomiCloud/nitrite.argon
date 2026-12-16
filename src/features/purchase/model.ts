/**
 * Feature-owned purchase models: plain TypeScript, only the fields this feature reads
 * (plus ids). The generated zinc contracts are mapped into these by mappers.ts, so a
 * contract change is a one-file change and nothing else here imports the transport layer.
 */

export interface CostPolicyLine {
  name: string;
  delta: number;
}

export interface CostDiscount {
  name: string | null;
  description: string | null;
  /** 'Flat' | 'Percentage' as zinc names them */
  type: string | null;
  amount: number;
}

export interface CostSummary {
  baseCost: number;
  policyLines: CostPolicyLine[];
  subtotal: number;
  discounts: CostDiscount[];
  final: number;
  /** zinc's exact decimal quote token; null while an old zinc omits it */
  quote: string | null;
}

export interface PriorityEligibility {
  eligible: boolean;
  /** null when a percent fee cannot be computed without a booking */
  fee: number | null;
  free: boolean;
  slotCap: number | null;
  slotsLeft: number | null;
}

export interface PassengerSummary {
  id: string;
  fullName: string;
  gender: string;
  passportNumber: string;
  /** dd-MM-yyyy, or null when zinc has none */
  passportExpiry: string | null;
}

/** One departure: what zinc prices and books. */
export interface SlotKey {
  date: string;
  time: string;
  direction: string;
}

/** Passenger details as submitted; passportExpiry is zinc's dd-MM-yyyy. */
export interface PassengerDetails {
  fullName: string;
  gender: string;
  passportNumber: string;
  passportExpiry: string;
}

export interface PurchaseOrder extends SlotKey {
  passenger: PassengerDetails;
  /** the quote token the customer confirmed; zinc re-checks it */
  expectedCost: string;
  /** "card" charges the saved card only when a seat is secured; omitted = the wallet (zinc's default) */
  paymentMethod?: 'card';
}
