import { describe, expect, it } from 'vitest';
import type { DiscountPrincipalRes } from '@/lib/api/core/data-contracts';
import {
  buildCreateReq,
  buildToggleReq,
  buildUpdateReq,
  canDelete,
  discountsHref,
  displayDiscount,
  emptyDraft,
  isValid,
  matcherChips,
  newestFirst,
  parseFilters,
  seedDraft,
  toApiQuery,
  validateDraft,
} from './logic';

const fmt = {
  number: (v: number, o?: Intl.NumberFormatOptions) => v.toLocaleString('en', o),
  money: (v: number) => `S$${v.toFixed(2)}`,
};

const base: DiscountPrincipalRes = {
  id: 'd1',
  record: { name: 'Early', description: 'desc', amount: 0.07, type: 'Percentage', leadTimeAtLeastHours: 24 },
  status: { disabled: false },
  target: { matchMode: 'Any', matches: [{ matchType: 'Role', value: 'staff' }] },
};

describe('filters', () => {
  it('sends Disabled only when the filter is non-empty', () => {
    expect(toApiQuery(parseFilters({}))).toEqual({ Search: '', DiscountType: '', MatchMode: '' });
    expect(toApiQuery(parseFilters({ disabled: 'true' })).Disabled).toBe(true);
    expect(toApiQuery(parseFilters({ disabled: 'false' })).Disabled).toBe(false);
  });
  it('builds a URL with only non-empty filters', () => {
    expect(discountsHref(parseFilters({}))).toBe('/discounts');
    expect(discountsHref(parseFilters({ search: 'a b', matchMode: 'All' }))).toBe(
      '/discounts?matchMode=All&search=a+b',
    );
  });
  it('reverses without mutating', () => {
    const a = [1, 2, 3];
    expect(newestFirst(a)).toEqual([3, 2, 1]);
    expect(a).toEqual([1, 2, 3]);
  });
});

describe('display', () => {
  it('shows percentages with at most one decimal and flat as money', () => {
    expect(displayDiscount({ type: 'Percentage', amount: 0.125 }, fmt)).toBe('12.5%');
    expect(displayDiscount({ type: 'Percentage', amount: 0.1 }, fmt)).toBe('10%');
    expect(displayDiscount({ type: 'Flat', amount: 3 }, fmt)).toBe('S$3.00');
  });
  it('lists matcher chips and a from/until window', () => {
    const x = {
      calendarDate: (d: Date) => `D${d.getDate()}`,
      clock: (s: string) => `T${s}`,
      dateTime: (s: string) => `DT${s}`,
      day: (s: string) => s,
      direction: (s: string) => s,
      leadAtLeast: (h: number) => `>=${h}h`,
      fromDate: (s: string) => `from ${s}`,
      untilDate: (s: string) => `until ${s}`,
    };
    expect(matcherChips({ amount: 1 }, x)).toEqual([]);
    expect(
      matcherChips(
        {
          amount: 1,
          matchDate: '05-01-2026',
          matchTime: '09:30:00',
          matchDayOfWeek: 'Monday',
          matchDirection: 'WToJ',
          leadTimeAtLeastHours: 24,
          effectiveAt: 'a',
          expiresAt: 'b',
        },
        x,
      ),
    ).toEqual(['D5', 'T09:30:00', 'monday', 'WToJ', '>=24h', 'DTa → DTb']);
    expect(matcherChips({ amount: 1, effectiveAt: 'a' }, x)).toEqual(['from DTa']);
    expect(matcherChips({ amount: 1, expiresAt: 'b' }, x)).toEqual(['until DTb']);
  });
});

describe('form', () => {
  it('validates like argon zod', () => {
    const ok = { ...emptyDraft(), name: 'x', description: 'yy', amount: '10' };
    expect(isValid(validateDraft(ok))).toBe(true);
    const bad = validateDraft({ ...emptyDraft(), amount: 'abc', matches: [{ matchType: '', value: '' }] });
    expect(bad.name).toBe('nameRequired');
    expect(bad.description).toBe('descriptionMin');
    expect(bad.amount).toBe('amountInvalid');
    expect(bad.matches[0]).toEqual({ matchType: 'matchTypeMissing', value: 'matchValueRequired' });
    expect(validateDraft({ ...ok, amount: '101' }).amount).toBe('percentRange');
    expect(validateDraft({ ...ok, type: 'Flat', amount: '101' }).amount).toBeUndefined();
    expect(validateDraft({ ...ok, amount: '-1' }).amount).toBe('amountInvalid');
    expect(validateDraft({ ...ok, name: 'n'.repeat(257) }).name).toBe('nameTooLong');
  });
  it('blocks submit when a slot matcher is on without a value', () => {
    const d = emptyDraft();
    d.name = 'x';
    d.description = 'yy';
    d.matchers.useLead = true;
    expect(isValid(validateDraft(d))).toBe(false);
  });
  it('divides percent by 100 on submit and multiplies when seeding', () => {
    expect(seedDraft(base).amount).toBe('7');
    const d = { ...seedDraft(base), amount: '12.5' };
    expect(buildUpdateReq(base, d).record.amount).toBe(0.125);
    expect(buildCreateReq({ ...emptyDraft(), amount: '7' }).record.amount).toBe(0.07);
    expect(buildCreateReq({ ...emptyDraft(), type: 'Flat', amount: '3' }).record.amount).toBe(3);
  });
  it('maps the lead matcher onto leadTimeAtLeastHours and keeps the rest of the record', () => {
    const d = seedDraft(base);
    expect(d.matchers.lead).toBe('24');
    const req = buildUpdateReq(base, { ...d, name: 'New' });
    expect(req.record.leadTimeAtLeastHours).toBe(24);
    expect(req.record.name).toBe('New');
    expect(req.target).toEqual({ matchMode: 'Any', matches: [{ matchType: 'Role', value: 'staff' }] });
    expect(req.status).toEqual({ disabled: false });
    d.matchers.useLead = false;
    expect(buildUpdateReq(base, d).record.leadTimeAtLeastHours).toBeNull();
  });
  it('creates for everyone by default', () => {
    expect(buildCreateReq(emptyDraft()).target).toEqual({ matchMode: 'None', matches: [] });
  });
  it('toggle sends the whole record and target with only disabled flipped', () => {
    const req = buildToggleReq(base, false);
    expect(req).toEqual({ record: base.record, target: base.target, status: { disabled: true } });
    expect(buildToggleReq({ ...base, status: { disabled: true } }, true).status.disabled).toBe(false);
  });
  it('delete needs the exact name', () => {
    expect(canDelete('Early', 'Early')).toBe(true);
    expect(canDelete('early', 'Early')).toBe(false);
    expect(canDelete('', 'Early')).toBe(false);
  });
});
