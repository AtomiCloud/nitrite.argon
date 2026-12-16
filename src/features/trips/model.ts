/**
 * Feature-owned trip models: plain TypeScript, no generated transport types.
 * `gateway.ts` (server) and `api.ts` / `passenger-api.ts` (browser) are the only files that touch the
 * generated zinc contracts; they map to and from these shapes field by field, so a contract change
 * is a change to a mapper, not to the components.
 */

/** The passenger on a booking. Zinc may omit any of these; the UI shows blanks. */
export interface BookingPassenger {
  fullName?: string | null;
  gender?: string | null;
  /** dd-MM-yyyy */
  passportExpiry?: string | null;
  passportNumber?: string | null;
}

/** One booking as the lists, cards and detail page show it. */
export interface Booking {
  id: string;
  userId?: string | null;
  /** dd-MM-yyyy */
  date?: string | null;
  /** HH:mm:ss */
  time?: string | null;
  direction?: string | null;
  passenger: BookingPassenger;
  /** ISO date-time */
  createdAt: string;
  /** ISO date-time */
  completedAt?: string | null;
  ticketLink?: string | null;
  ticketNo?: string | null;
  bookingNo?: string | null;
  status?: string | null;
  priority: boolean;
  recoveryRetries?: number | null;
  /** ISO date-time */
  firstRecoveringAt?: string | null;
  /** "wallet" or "card" (zinc's default is the wallet) */
  paymentMethod?: string | null;
  /** the charge behind a card booking, when zinc sends it */
  payment?: BookingPayment | null;
}

/** What a customer sees of a booking's payment (CARD-V1 2.9). Every part is optional until zinc sends it. */
export interface BookingPayment {
  method?: string | null;
  /** CardCharges.State: Authorized | Capturing | Captured | CaptureFailed | Voided | Refunded ... */
  chargeState?: string | null;
  amount?: number | null;
  cardBrand?: string | null;
  cardLast4?: string | null;
  /** pending | settled (zinc's words, any case) */
  refundStatus?: string | null;
  refundAmount?: number | null;
}

/** The owner of a booking, shown to admins. */
export interface BookingUser {
  id?: string | null;
  username?: string | null;
  email?: string | null;
}

export interface BookingWithUser {
  booking: Booking;
  user: BookingUser;
}

/** A saved passenger on the passengers page. */
export interface Passenger {
  id: string;
  userId?: string | null;
  fullName?: string | null;
  gender?: string | null;
  /** dd-MM-yyyy */
  passportExpiry?: string | null;
  passportNumber?: string | null;
}

/** Where a booking stands in the buy queue. `position == null` means it is no longer queued. */
export interface BookingQueue {
  status?: string | null;
  position?: number | null;
  total?: number | null;
  priorityTotal?: number | null;
  normalTotal?: number | null;
}

/** An admin's read-only "does our KTMB account hold this ticket" check. */
export interface KtmbCheck {
  id: string;
  bookingId: string;
  /** Pending | Found | NotFound | Departed | anything else is an error */
  status: string;
  /** ISO date-time */
  requestedAt: string;
  requestedBy?: string | null;
  /** ISO date-time */
  checkedAt?: string | null;
  ktmbBookingNo?: string | null;
  ktmbTicketNo?: string | null;
  claimedByBookingId?: string | null;
  claimedBySelf: boolean;
  error?: string | null;
}

/** A fee rule: `percentage` is in percent (4 = 4%), `flatAmount` and `cap` in SGD. */
export interface Fee {
  percentage: number;
  flatAmount: number;
  cap?: number | null;
}

/** Whether a Pending booking may jump the queue, and what that costs. */
export interface PriorityEligibility {
  eligible: boolean;
  /** null when a percent fee cannot be computed without a booking in scope */
  fee?: number | null;
  /** the calling user boosts for free (the fee is 0 when true) */
  free?: boolean;
  /** only when the matched rule caps the timeslot */
  slotCap?: number | null;
  slotsLeft?: number | null;
}

/** `{userId}` scope for owner-or-admin calls: admins omit it. */
export interface OwnerScope {
  userId?: string;
}

/** What the admin completes a stuck booking with. */
export interface ManualCompletion {
  file: File;
  bookingNo: string;
  ticketNo: string;
}
