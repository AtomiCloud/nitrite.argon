import type { PriorityEligibility } from './model';

/**
 * Whether to offer the priority upgrade, given zinc's eligibility answer.
 *  - free boost: always offered (no money moves);
 *  - paid boost: charged from the wallet, so offered only while the wallet-purchase flag is on. With it off zinc
 *    refuses the charge; hiding the button keeps the customer from being offered something it will refuse;
 *  - an admin keeps the assisted tool (same carve-out as `paymentOptions`: an admin's wallet purchase is an
 *    admin-only tool and stays).
 */
export function canOfferPriority(
  eligibility: Pick<PriorityEligibility, 'eligible' | 'free'>,
  ctx: { walletPurchase: boolean; isAdmin: boolean },
): boolean {
  if (eligibility.eligible !== true) return false;
  if (eligibility.free === true) return true;
  return ctx.walletPurchase || ctx.isAdmin;
}
