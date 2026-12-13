export type BaseCostCode = 'required' | 'invalidNumber' | 'mustBePositive' | 'valid';

/**
 * Base cost input check (argon routes/costs isValid). 0 is intentionally
 * rejected: zinc treats a zero base cost as "free", which conflicts with the
 * refundable deposit + service-fee pricing model.
 */
export function validateBaseCost(s: string): BaseCostCode {
  if (s.length === 0) return 'required';
  const n = Number(s);
  if (Number.isNaN(n)) return 'invalidNumber';
  if (n <= 0) return 'mustBePositive';
  return 'valid';
}
