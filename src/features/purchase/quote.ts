import type { CostSummary } from './model';

/** Compare zinc's canonical decimal quote tokens without passing them through
 * JavaScript number precision. */
export function samePriceQuote(quoted: unknown, current: unknown): boolean {
  return typeof quoted === 'string' && quoted.length > 0 && quoted === current;
}

/** Prefer zinc's lossless quote token. The numeric fallback keeps purchases
 * working while argon is deployed ahead of the zinc API that adds `quote`.
 * Once zinc is live every new response takes the exact-token path. Operates on
 * the purchase feature's own `CostSummary`, never the transport response. */
export function priceQuote(summary: Pick<CostSummary, 'final' | 'quote'>): string {
  if (typeof summary.quote === 'string' && summary.quote.length > 0) return summary.quote;
  return Number.isFinite(summary.final) ? String(summary.final) : '';
}
