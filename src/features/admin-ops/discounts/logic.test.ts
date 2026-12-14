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
    // Arrange: inputs are inline
    // Act
    const noFilter = toApiQuery(parseFilters({}));
    const disabledFilter = toApiQuery(parseFilters({ disabled: 'true' }));
    const enabledFilter = toApiQuery(parseFilters({ disabled: 'false' }));
    // Assert
    expect(noFilter).toEqual({ Search: '', DiscountType: '', MatchMode: '' });
    expect(disabledFilter.Disabled).toBe(true);
    expect(enabledFilter.Disabled).toBe(false);
  });
  it('builds a URL with only non-empty filters', () => {
    // Arrange: inputs are inline
    // Act
    const unfiltered = discountsHref(parseFilters({}));
    const filtered = discountsHref(parseFilters({ search: 'a b', matchMode: 'All' }));
    // Assert
    expect(unfiltered).toBe('/discounts');
    expect(filtered).toBe('/discounts?matchMode=All&search=a+b');
  });
  it('reverses without mutating', () => {
    // Arrange
    const a = [1, 2, 3];
    // Act
    const reversed = newestFirst(a);
    // Assert
    expect(reversed).toEqual([3, 2, 1]);
    expect(a).toEqual([1, 2, 3]);
  });
});

describe('display', () => {
  it('shows percentages with at most one decimal and flat as money', () => {
    // Arrange: inputs are inline
    // Act
    const fractionalPercent = displayDiscount({ type: 'Percentage', amount: 0.125 }, fmt);
    const wholePercent = displayDiscount({ type: 'Percentage', amount: 0.1 }, fmt);
    const flat = displayDiscount({ type: 'Flat', amount: 3 }, fmt);
    // Assert
    expect(fractionalPercent).toBe('12.5%');
    expect(wholePercent).toBe('10%');
    expect(flat).toBe('S$3.00');
  });
  it('lists matcher chips and a from/until window', () => {
    // Arrange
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
    // Act
    const bare = matcherChips({ amount: 1 }, x);
    const full = matcherChips(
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
    );
    const from = matcherChips({ amount: 1, effectiveAt: 'a' }, x);
    const until = matcherChips({ amount: 1, expiresAt: 'b' }, x);
    // Assert
    expect(bare).toEqual([]);
    expect(full).toEqual(['D5', 'T09:30:00', 'monday', 'WToJ', '>=24h', 'DTa → DTb']);
    expect(from).toEqual(['from DTa']);
    expect(until).toEqual(['until DTb']);
  });
});

describe('form', () => {
  it('validates like argon zod', () => {
    // Arrange
    const ok = { ...emptyDraft(), name: 'x', description: 'yy', amount: '10' };
    // Act
    const valid = isValid(validateDraft(ok));
    const bad = validateDraft({ ...emptyDraft(), amount: 'abc', matches: [{ matchType: '', value: '' }] });
    const tooBigPercent = validateDraft({ ...ok, amount: '101' }).amount;
    const tooBigFlat = validateDraft({ ...ok, type: 'Flat', amount: '101' }).amount;
    const negativeAmount = validateDraft({ ...ok, amount: '-1' }).amount;
    const tooLongName = validateDraft({ ...ok, name: 'n'.repeat(257) }).name;
    // Assert
    expect(valid).toBe(true);
    expect(bad.name).toBe('nameRequired');
    expect(bad.description).toBe('descriptionMin');
    expect(bad.amount).toBe('amountInvalid');
    expect(bad.matches[0]).toEqual({ matchType: 'matchTypeMissing', value: 'matchValueRequired' });
    expect(tooBigPercent).toBe('percentRange');
    expect(tooBigFlat).toBeUndefined();
    expect(negativeAmount).toBe('amountInvalid');
    expect(tooLongName).toBe('nameTooLong');
  });
  it('blocks submit when a slot matcher is on without a value', () => {
    // Arrange
    const d = emptyDraft();
    d.name = 'x';
    d.description = 'yy';
    d.matchers.useLead = true;
    // Act
    const valid = isValid(validateDraft(d));
    // Assert
    expect(valid).toBe(false);
  });
  it('divides percent by 100 on submit and multiplies when seeding', () => {
    // Arrange
    const d = { ...seedDraft(base), amount: '12.5' };
    // Act
    const seededAmount = seedDraft(base).amount;
    const updatedAmount = buildUpdateReq(base, d).record.amount;
    const createdPercentAmount = buildCreateReq({ ...emptyDraft(), amount: '7' }).record.amount;
    const createdFlatAmount = buildCreateReq({ ...emptyDraft(), type: 'Flat', amount: '3' }).record.amount;
    // Assert
    expect(seededAmount).toBe('7');
    expect(updatedAmount).toBe(0.125);
    expect(createdPercentAmount).toBe(0.07);
    expect(createdFlatAmount).toBe(3);
  });
  it('maps the lead matcher onto leadTimeAtLeastHours and keeps the rest of the record', () => {
    // Arrange
    const d = seedDraft(base);
    // Act
    const req = buildUpdateReq(base, { ...d, name: 'New' });
    // Assert
    expect(d.matchers.lead).toBe('24');
    expect(req.record.leadTimeAtLeastHours).toBe(24);
    expect(req.record.name).toBe('New');
    expect(req.target).toEqual({ matchMode: 'Any', matches: [{ matchType: 'Role', value: 'staff' }] });
    expect(req.status).toEqual({ disabled: false });

    // Arrange
    d.matchers.useLead = false;
    // Act
    const withoutLead = buildUpdateReq(base, d);
    // Assert
    expect(withoutLead.record.leadTimeAtLeastHours).toBeNull();
  });
  it('creates for everyone by default', () => {
    // Arrange: inputs are inline
    // Act
    const req = buildCreateReq(emptyDraft());
    // Assert
    expect(req.target).toEqual({ matchMode: 'None', matches: [] });
  });
  it('toggle sends the whole record and target with only disabled flipped', () => {
    // Arrange: the shared discount `base`; the already-disabled copy is built inline
    // Act
    const req = buildToggleReq(base, false);
    const enabled = buildToggleReq({ ...base, status: { disabled: true } }, true);
    // Assert
    expect(req).toEqual({ record: base.record, target: base.target, status: { disabled: true } });
    expect(enabled.status.disabled).toBe(false);
  });
  it('delete needs the exact name', () => {
    // Arrange: inputs are inline
    // Act
    const exact = canDelete('Early', 'Early');
    const wrongCase = canDelete('early', 'Early');
    const empty = canDelete('', 'Early');
    // Assert
    expect(exact).toBe(true);
    expect(wrongCase).toBe(false);
    expect(empty).toBe(false);
  });
});
