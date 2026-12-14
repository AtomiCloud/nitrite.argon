/**
 * Schedules-owned models. Features read these, never the generated zinc
 * contracts; `gateway.ts` is the only place that maps between the two.
 */

export interface PriceLine {
  name?: string | null;
  delta: number;
}

export interface PriceDiscount {
  name?: string | null;
  description?: string | null;
  amount: number;
  type?: string | null;
  matchDate?: string | null;
  matchTime?: string | null;
  matchDayOfWeek?: string | null;
  matchDirection?: string | null;
  leadTimeAtLeastHours?: number | null;
  effectiveAt?: string | null;
  expiresAt?: string | null;
}

/** Exact price of one slot for this user. */
export interface SlotPrice {
  time?: string | null;
  baseCost: number;
  policyLines?: PriceLine[] | null;
  subtotal: number;
  discounts?: PriceDiscount[] | null;
  final: number;
  quote?: string | null;
}

/** One day's release state. `confirmed: false` means KTMB has not released the date. */
export interface DaySchedule {
  date?: string | null;
  confirmed: boolean;
  jToWExcluded?: string[] | null;
  wToJExcluded?: string[] | null;
}

/** Queue length for one slot. */
export interface QueueCount {
  time?: string | null;
  ticketsNeeded: number;
  priority?: number;
  normal?: number;
}
