import type { CostSummary } from './model';

/** Compare zinc's canonical decimal quote tokens without passing them through
 * JavaScript number precision. */
export function samePriceQuote(quoted: unknown, current: unknown): boolean {
  return typeof quoted === 'string' && quoted.length > 0 && quoted === current;
}

/**
 * zinc's canonical decimal for an amount the customer approved (`expectedPriorityFee`): no trailing zeros, "0" for a
 * free boost ("2.5", never "2.50"). Money here has at most two places, so JavaScript's own text is exact.
 */
export function canonicalAmount(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Prefer zinc's lossless quote token. The numeric fallback keeps purchases
 * working while argon is deployed ahead of the zinc API that adds `quote`.
 * Once zinc is live every new response takes the exact-token path. Operates on
 * the purchase feature's own `CostSummary`, never the transport response. */
export function priceQuote(summary: Pick<CostSummary, 'final' | 'quote'>): string {
  if (typeof summary.quote === 'string' && summary.quote.length > 0) return summary.quote;
  return Number.isFinite(summary.final) ? String(summary.final) : '';
}
