import type { PriorityEligibility } from './model';

/**
 * Whether to offer the priority upgrade, given zinc's eligibility answer.
 *  - free boost: always offered (no money moves);
 *  - paid boost on a CARD booking: zinc charges it to the card, so it stays offered;
 *  - paid boost on a (legacy) WALLET booking: charged from the booking owner's wallet. Owner ruling: nobody pays from
 *    their own wallet, so it is offered ONLY as an admin's assisted tool on SOMEONE ELSE's booking (same carve-out as
 *    `paymentOptions`), whatever zinc's wallet-purchase flag says.
 */
export function canOfferPriority(
  eligibility: Pick<PriorityEligibility, 'eligible' | 'free'>,
  ctx: { isAdmin: boolean; forSelf: boolean; paymentMethod?: string | null },
): boolean {
  if (eligibility.eligible !== true) return false;
  if (eligibility.free === true) return true;
  if (ctx.paymentMethod?.toLowerCase() === 'card') return true;
  return ctx.isAdmin && !ctx.forSelf;
}
