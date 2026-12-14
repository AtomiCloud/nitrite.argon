import { calendarDateForDisplay } from '@/lib/time/singapore';
import type {
  CreateDiscountReq,
  DiscountPrincipalRes,
  DiscountRecordRes,
  UpdateDiscountReq,
} from '@/lib/api/core/data-contracts';
import {
  buildMatchers,
  emptyMatchers,
  fromZincDate,
  seedMatchers,
  validateMatchers,
  type MatcherDraft,
  type MatcherErrorKey,
} from '@/features/admin-ops/shared/matchers';

/* ------------------------------------------------------------------ filters */

export interface DiscountFilters {
  search: string;
  discountType: string;
  matchMode: string;
  disabled: string;
}

export const EMPTY_FILTERS: DiscountFilters = { search: '', discountType: '', matchMode: '', disabled: '' };

type Raw = string | null | undefined;

/** argon read each param with `?? ''`; nothing is validated client-side. */
export function parseFilters(sp: {
  search?: Raw;
  discountType?: Raw;
  matchMode?: Raw;
  disabled?: Raw;
}): DiscountFilters {
  return {
    search: sp.search ?? '',
    discountType: sp.discountType ?? '',
    matchMode: sp.matchMode ?? '',
    disabled: sp.disabled ?? '',
  };
}

/** Query for `vDiscountDetail`: `Disabled` only when the filter is non-empty (argon). */
export function toApiQuery(f: DiscountFilters): {
  Search: string;
  DiscountType: string;
  MatchMode: string;
  Disabled?: boolean;
} {
  const q: { Search: string; DiscountType: string; MatchMode: string; Disabled?: boolean } = {
    Search: f.search,
    DiscountType: f.discountType,
    MatchMode: f.matchMode,
  };
  if (f.disabled) q.Disabled = f.disabled === 'true';
  return q;
}

/** `/discounts?...` with only the non-empty filters. */
export function discountsHref(f: DiscountFilters): string {
  const p = new URLSearchParams();
  if (f.discountType) p.set('discountType', f.discountType);
  if (f.matchMode) p.set('matchMode', f.matchMode);
  if (f.disabled) p.set('disabled', f.disabled);
  if (f.search) p.set('search', f.search);
  const q = p.toString();
  return q ? `/discounts?${q}` : '/discounts';
}

export function hasActiveFilters(f: DiscountFilters): boolean {
  return f.search !== '' || f.discountType !== '' || f.matchMode !== '' || f.disabled !== '';
}

/** argon reversed the list client-side (newest first). Never mutates the input. */
export function newestFirst<T>(rows: readonly T[]): T[] {
  return [...rows].reverse();
}

/* ------------------------------------------------------------------ display */

/** The amount a discount provides: Percentage `amount*100` (<=1 decimal) + '%', Flat money. */
export function displayDiscount(
  record: Pick<DiscountRecordRes, 'type' | 'amount'>,
  fmt: { number: (v: number, o?: Intl.NumberFormatOptions) => string; money: (v: number) => string },
): string {
  if (record.type === 'Percentage') return `${fmt.number(record.amount * 100, { maximumFractionDigits: 1 })}%`;
  return fmt.money(record.amount);
}

export interface ChipFormatters {
  calendarDate: (d: Date) => string;
  clock: (time: string) => string;
  dateTime: (iso: string) => string;
  day: (lower: string) => string;
  direction: (dir: string) => string;
  leadAtLeast: (hours: number) => string;
  fromDate: (date: string) => string;
  untilDate: (date: string) => string;
}

/** Compact chips for the slot matchers a discount carries; empty = applies to every slot. */
export function matcherChips(r: DiscountRecordRes, x: ChipFormatters): string[] {
  const chips: string[] = [];
  const date = fromZincDate(r.matchDate);
  if (r.matchDate && date) chips.push(x.calendarDate(calendarDateForDisplay(date)));
  if (r.matchTime) chips.push(x.clock(r.matchTime));
  if (r.matchDayOfWeek) chips.push(x.day(r.matchDayOfWeek.toLowerCase()));
  if (r.matchDirection) chips.push(x.direction(r.matchDirection));
  if (r.leadTimeAtLeastHours != null) chips.push(x.leadAtLeast(r.leadTimeAtLeastHours));
  if (r.effectiveAt != null || r.expiresAt != null) {
    const from = r.effectiveAt == null ? '' : x.dateTime(r.effectiveAt);
    const to = r.expiresAt == null ? '' : x.dateTime(r.expiresAt);
    if (from !== '' && to !== '') chips.push(`${from} → ${to}`);
    else if (from !== '') chips.push(x.fromDate(from));
    else chips.push(x.untilDate(to));
  }
  return chips;
}

/* -------------------------------------------------------------------- forms */

export interface MatchRow {
  matchType: string;
  value: string;
}

export interface DiscountDraft {
  name: string;
  description: string;
  /** percent (0-100) for Percentage, money for Flat; kept as typed text */
  amount: string;
  type: string;
  matchMode: string;
  matches: MatchRow[];
  matchers: MatcherDraft;
}

export type DraftErrorKey =
  | 'nameRequired'
  | 'nameTooLong'
  | 'descriptionMin'
  | 'descriptionTooLong'
  | 'amountInvalid'
  | 'percentRange'
  | 'matchTypeMissing'
  | 'matchValueRequired'
  | 'matchValueTooLong';

export interface DraftErrors {
  name?: DraftErrorKey;
  description?: DraftErrorKey;
  amount?: DraftErrorKey;
  /** per match row */
  matches: { matchType?: DraftErrorKey; value?: DraftErrorKey }[];
  matchers: MatcherErrorKey[];
}

/** No user/role targeting means the discount is for everyone (argon default). */
export function emptyDraft(): DiscountDraft {
  return {
    name: '',
    description: '',
    amount: '0',
    type: 'Percentage',
    matchMode: 'None',
    matches: [],
    matchers: emptyMatchers(),
  };
}

/** Trim float noise: 0.07 * 100 -> 7, not 7.000000000000001. */
function scale(v: number, by: number): number {
  return Number((v * by).toFixed(6));
}

/** Update dialog seed: percentage is stored as a fraction, edited as a percent. */
export function seedDraft(d: DiscountPrincipalRes): DiscountDraft {
  const r = d.record;
  const amount = r.type === 'Percentage' ? scale(r.amount, 100) : r.amount;
  return {
    name: r.name ?? '',
    description: r.description ?? '',
    amount: String(amount),
    type: r.type ?? 'Percentage',
    matchMode: d.target.matchMode ?? 'None',
    matches: (d.target.matches ?? []).map(m => ({ matchType: m.matchType ?? '', value: m.value ?? '' })),
    matchers: seedMatchers({
      matchDate: r.matchDate,
      matchTime: r.matchTime,
      matchDayOfWeek: r.matchDayOfWeek,
      matchDirection: r.matchDirection,
      lead: r.leadTimeAtLeastHours,
      effectiveAt: r.effectiveAt,
      expiresAt: r.expiresAt,
    }),
  };
}

/** argon coerced with Number(): '' counts as 0. We require something typed. */
function parseAmount(text: string): number | null {
  if (text.trim() === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function validateDraft(d: DiscountDraft): DraftErrors {
  const e: DraftErrors = { matches: [], matchers: validateMatchers(d.matchers) };
  if (d.name.length < 1) e.name = 'nameRequired';
  else if (d.name.length > 256) e.name = 'nameTooLong';
  if (d.description.length < 2) e.description = 'descriptionMin';
  else if (d.description.length > 2048) e.description = 'descriptionTooLong';
  const amount = parseAmount(d.amount);
  if (amount == null || amount < 0) e.amount = 'amountInvalid';
  else if (d.type === 'Percentage' && amount > 100) e.amount = 'percentRange';
  e.matches = d.matches.map(m => {
    const row: { matchType?: DraftErrorKey; value?: DraftErrorKey } = {};
    if (m.matchType !== 'Role' && m.matchType !== 'UserId') row.matchType = 'matchTypeMissing';
    if (m.value.length < 1) row.value = 'matchValueRequired';
    else if (m.value.length > 256) row.value = 'matchValueTooLong';
    return row;
  });
  return e;
}

export function isValid(e: DraftErrors): boolean {
  return (
    !e.name && !e.description && !e.amount && e.matchers.length === 0 && e.matches.every(m => !m.matchType && !m.value)
  );
}

function recordFromDraft(d: DiscountDraft): CreateDiscountReq['record'] {
  const m = buildMatchers(d.matchers);
  const amount = parseAmount(d.amount) ?? 0;
  return {
    name: d.name,
    description: d.description,
    amount: d.type === 'Percentage' ? scale(amount, 0.01) : amount,
    type: d.type,
    matchDate: m.matchDate,
    matchTime: m.matchTime,
    matchDayOfWeek: m.matchDayOfWeek,
    matchDirection: m.matchDirection,
    leadTimeAtLeastHours: m.lead,
    effectiveAt: m.effectiveAt,
    expiresAt: m.expiresAt,
  };
}

function targetFromDraft(d: DiscountDraft): CreateDiscountReq['target'] {
  return { matchMode: d.matchMode, matches: d.matches.map(m => ({ matchType: m.matchType, value: m.value })) };
}

export function buildCreateReq(d: DiscountDraft): CreateDiscountReq {
  return { target: targetFromDraft(d), record: recordFromDraft(d) };
}

/** Whole record kept (argon spread `discount.record`), edited fields + matchers overwrite it. */
export function buildUpdateReq(current: DiscountPrincipalRes, d: DiscountDraft): UpdateDiscountReq {
  return {
    target: targetFromDraft(d),
    record: { ...current.record, ...recordFromDraft(d) },
    status: { ...current.status },
  };
}

/** The enable switch: whole record + target, only `status.disabled` toggled. */
export function buildToggleReq(current: DiscountPrincipalRes, enabled: boolean): UpdateDiscountReq {
  return {
    record: { ...current.record },
    target: { ...current.target },
    status: { ...current.status, disabled: !enabled },
  };
}

/** Delete requires typing the discount name exactly. */
export function canDelete(typed: string, name: string | null | undefined): boolean {
  return typed === (name ?? '');
}
