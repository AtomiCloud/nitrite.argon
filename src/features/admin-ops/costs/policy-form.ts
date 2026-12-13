import type { CostPolicyPrincipalRes, CostPolicyReq } from '@/lib/api/core/data-contracts';
import {
  buildMatchers,
  seedMatchers,
  validateMatchers,
  type MatcherDraft,
  type MatcherErrorKey,
} from '../shared/matchers';

/** Add/edit state of one cost policy (port of argon PolicyDialog form state). */
export interface CostPolicyDraft {
  name: string;
  enabled: boolean;
  /** '+' surcharge | '-' discount */
  sign: '+' | '-';
  /** magnitude typed by the admin */
  amount: string;
  kind: 'flat' | 'percent';
  matchers: MatcherDraft;
}

export type CostPolicyErrorKey = 'nameRequired' | 'amountInvalid' | 'percentRange' | MatcherErrorKey;

export function seedPolicy(p: CostPolicyPrincipalRes | null): CostPolicyDraft {
  return {
    name: p?.name ?? '',
    enabled: p?.enabled ?? true,
    sign: p != null && p.amount < 0 ? '-' : '+',
    amount: p != null ? String(Number(Math.abs(p.amount).toFixed(2))) : '',
    kind: p?.isPercentage ? 'percent' : 'flat',
    matchers: seedMatchers(
      p == null
        ? null
        : {
            matchDate: p.matchDate,
            matchTime: p.matchTime,
            matchDayOfWeek: p.matchDayOfWeek,
            matchDirection: p.matchDirection,
            lead: p.leadTimeUnderHours,
            effectiveAt: p.effectiveAt,
            expiresAt: p.expiresAt,
          },
    ),
  };
}

const twoDecimals = (x: number) => {
  const r = x.toString().split('.');
  return r.length < 2 || r[1].length <= 2;
};

/** Amount rule: > 0, at most 2 decimals, percent <= 100. */
export function amountError(amount: string, kind: 'flat' | 'percent'): 'amountInvalid' | 'percentRange' | null {
  const n = Number(amount);
  if (amount.trim() === '' || !Number.isFinite(n) || n <= 0 || !twoDecimals(n)) return 'amountInvalid';
  if (kind === 'percent' && n > 100) return 'percentRange';
  return null;
}

export function validatePolicy(d: CostPolicyDraft): { errors: CostPolicyErrorKey[]; matcherErrors: MatcherErrorKey[] } {
  const errors: CostPolicyErrorKey[] = [];
  if (d.name.trim().length === 0) errors.push('nameRequired');
  const a = amountError(d.amount, d.kind);
  if (a) errors.push(a);
  const matcherErrors = validateMatchers(d.matchers);
  return { errors: [...errors, ...matcherErrors], matcherErrors };
}

export function buildPolicyReq(d: CostPolicyDraft): CostPolicyReq {
  const m = buildMatchers(d.matchers);
  return {
    name: d.name.trim(),
    enabled: d.enabled,
    matchDate: m.matchDate,
    matchTime: m.matchTime,
    matchDayOfWeek: m.matchDayOfWeek,
    matchDirection: m.matchDirection,
    leadTimeUnderHours: m.lead,
    amount: (d.sign === '-' ? -1 : 1) * Number(d.amount),
    isPercentage: d.kind === 'percent',
    effectiveAt: m.effectiveAt,
    expiresAt: m.expiresAt,
  };
}

/** zinc has no PATCH: toggling `enabled` re-sends the whole policy. */
export function policyToReq(p: CostPolicyPrincipalRes, enabled: boolean): CostPolicyReq {
  return {
    name: p.name,
    enabled,
    matchDate: p.matchDate ?? null,
    matchTime: p.matchTime ?? null,
    matchDayOfWeek: p.matchDayOfWeek ?? null,
    matchDirection: p.matchDirection ?? null,
    leadTimeUnderHours: p.leadTimeUnderHours ?? null,
    amount: p.amount,
    isPercentage: p.isPercentage,
    effectiveAt: p.effectiveAt ?? null,
    expiresAt: p.expiresAt ?? null,
  };
}
