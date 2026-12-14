// Both the schedule cards and the purchase quote depend on wall-clock lead
// time. This custom SvelteKit dependency lets one lightweight client timer
// refresh only the loaders that contain live pricing.
export const LIVE_PRICING_DEPENDENCY = 'app:live-pricing';
export const LIVE_PRICING_REFRESH_MS = 30_000;

/** The two fields the replay needs; any feature's discount model satisfies it. */
export interface DiscountLike {
  type?: string | null;
  amount: number;
}

/** One rendered discount line: the amount BEFORE this discount (struck out in
 * the UI) and the amount AFTER it. */
interface DiscountStep<D extends DiscountLike = DiscountLike> {
  discount: D;
  before: number;
  after: number;
}

/**
 * Expands a summary's discounts into sequential before/after steps so the UI
 * can strike out the pre-discount amount next to each discounted result (the
 * strikeout is the DISCOUNT signature — policy lines never strike out).
 *
 * Steps replay zinc's order (Flat subtracts, Percentage multiplies, floored
 * at 0), but the LAST step always lands exactly on the server's `final` so
 * client-side rounding can never disagree with what is actually charged.
 */
export function discountSteps<D extends DiscountLike>(
  subtotal: number,
  final: number,
  discounts: D[] | null | undefined,
): DiscountStep<D>[] {
  const ds = discounts ?? [];
  const steps: DiscountStep<D>[] = [];
  let running = subtotal;
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i];
    const computed = d.type === 'Flat' ? running - d.amount : running * (1 - d.amount);
    const after = i === ds.length - 1 ? final : Math.max(0, computed);
    steps.push({ discount: d, before: running, after });
    running = after;
  }
  return steps;
}

export type { DiscountStep };
