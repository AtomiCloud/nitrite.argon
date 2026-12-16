import type { FeeRes, SetFeeReq } from '@/lib/api/core/data-contracts';

export type AddField = 'percentage' | 'flatAmount' | 'cap' | 'effectiveAt';
export type AddErrorKey =
  | 'percentRange'
  | 'flatRange'
  | 'precision'
  | 'finite'
  | 'capRange'
  | 'effectiveInvalid'
  | 'effectivePast';

/** Raw text of the add-change form (all strings, like the inputs). */
export interface AddDraft {
  percentage: string;
  flatAmount: string;
  /** "" = uncapped (NOT 0) */
  cap: string;
  /** datetime-local value in the admin's timezone; "" = immediate */
  effectiveAt: string;
}

export const twoDecimals = (x: number): boolean => {
  const r = x.toString().split('.');
  return r.length === 2 ? r[1]!.length <= 2 : true;
};

/** Seed the form with the current fee (float noise trimmed to 2dp). */
export function seedAddDraft(f: FeeRes | null): AddDraft {
  return {
    percentage: f != null ? String(Number(f.percentage.toFixed(2))) : '',
    flatAmount: f != null ? String(Number(f.flatAmount.toFixed(2))) : '',
    cap: f?.cap != null ? String(Number(f.cap.toFixed(2))) : '',
    effectiveAt: '',
  };
}

/** "now" as a datetime-local `min` (local timezone, minute precision). */
export function nowLocalMinute(now: Date = new Date()): string {
  const d = new Date(now.getTime());
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function numberField(raw: string, max: number, rangeKey: 'percentRange' | 'flatRange'): AddErrorKey | null {
  const s = raw.trim();
  // "" must NOT coerce to 0: 0 removes the fee, a cleared field must not
  if (s === '') return rangeKey;
  const n = Number(s);
  if (Number.isNaN(n) || n < 0 || n > max) return rangeKey;
  if (!Number.isFinite(n)) return 'finite';
  if (!twoDecimals(n)) return 'precision';
  return null;
}

/** One error key per invalid field (absent = valid). */
export function validateAddDraft(d: AddDraft, now: number = Date.now()): Partial<Record<AddField, AddErrorKey>> {
  const errors: Partial<Record<AddField, AddErrorKey>> = {};
  const p = numberField(d.percentage, 100, 'percentRange');
  if (p) errors.percentage = p;
  const f = numberField(d.flatAmount, 10000, 'flatRange');
  if (f) errors.flatAmount = f;
  const cap = d.cap.trim();
  if (cap !== '') {
    const n = Number(cap);
    if (!(Number.isFinite(n) && n > 0 && n <= 100000 && twoDecimals(n))) errors.cap = 'capRange';
  }
  if (d.effectiveAt !== '') {
    const t = new Date(d.effectiveAt).getTime();
    if (Number.isNaN(t)) errors.effectiveAt = 'effectiveInvalid';
    else if (t <= now) errors.effectiveAt = 'effectivePast';
  }
  return errors;
}

/** Request for a VALID draft: datetime-local -> UTC ISO, empty cap -> null (uncapped). */
export function buildFeeReq(d: AddDraft): SetFeeReq {
  return {
    percentage: Number(d.percentage.trim()),
    flatAmount: Number(d.flatAmount.trim()),
    effectiveAt: d.effectiveAt !== '' ? new Date(d.effectiveAt).toISOString() : null,
    cap: d.cap.trim() === '' ? null : Number(d.cap.trim()),
  };
}
