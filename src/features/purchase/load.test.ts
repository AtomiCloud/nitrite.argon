import { describe, expect, it, vi } from 'vitest';
import type { CostSummary, PassengerSummary, PriorityEligibility } from './model';

vi.mock('server-only', () => ({}));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));
vi.mock('./gateway', () => ({ zincPurchaseGateway: () => ({}) }));

const { loadPurchase, purchaseRedirect } = await import('./load');
type Gateway = NonNullable<Parameters<typeof loadPurchase>[3]>;

const ok = <T>(data: T) => ({ ok: true as const, data });
const failure = { kind: 'unavailable' as const, code: 'x', status: 503, title: 'Down', message: 'Down' };
const passenger: PassengerSummary = {
  id: 'p',
  fullName: 'Tan',
  gender: 'M',
  passportNumber: 'K1',
  passportExpiry: null,
};
const cost: CostSummary = { baseCost: 10, policyLines: [], subtotal: 10, discounts: [], final: 10, quote: '10.00' };
const eligible: PriorityEligibility = { eligible: true, fee: 2, free: false, slotCap: null, slotsLeft: null };
const q = { date: '10-03-2027', time: '12:00:00', direction: 'WToJ' as const, userId: 'u' };

function gateway(over: Partial<Gateway> = {}): Gateway {
  return {
    timetable: async () => ok(['12:00:00']),
    passengers: async () => ok([passenger]),
    quote: async () => ok(cost),
    eligibility: async () => ok(eligible),
    scheduleOn: async () => ok([]),
    ...over,
  };
}

describe('loadPurchase with an injected gateway', () => {
  it('loads passengers, quote and eligibility for the slot', async () => {
    // Arrange
    const quote = vi.fn(async () => ok(cost));
    const g = gateway({ quote });
    // Act
    const r = await loadPurchase('t', q, { isAdmin: false, ownUserId: 'me' }, g);
    // Assert
    expect(r).toMatchObject({ ok: true, eligibility: { eligible: true } });
    expect(quote).toHaveBeenCalledWith({ date: q.date, time: q.time, direction: q.direction });
  });

  it('degrades eligibility to "not eligible" instead of blocking the purchase', async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const g = gateway({ eligibility: async () => ({ ok: false, problem: failure }) });
    // Act
    const r = await loadPurchase('t', q, { isAdmin: false, ownUserId: 'me' }, g);
    // Assert
    expect(r).toMatchObject({ ok: true, eligibility: { eligible: false, fee: 0 } });
  });

  it('fails when the quote fails', async () => {
    // Arrange
    const g = gateway({ quote: async () => ({ ok: false, problem: failure }) });
    // Act
    const r = await loadPurchase('t', q, { isAdmin: false, ownUserId: 'me' }, g);
    // Assert
    expect(r).toEqual({ ok: false, problem: failure });
  });

  it("asks for the purchase target's saved passengers, never every user's", async () => {
    // Arrange
    const passengers = vi.fn<Gateway['passengers']>(async () => ok([passenger]));
    const g = gateway({ passengers });
    // Act
    await loadPurchase('t', { ...q, userId: 'me' }, { isAdmin: true, ownUserId: 'me' }, g);
    await loadPurchase('t', { ...q, userId: 'me' }, { isAdmin: false, ownUserId: 'me' }, g);
    await loadPurchase('t', { ...q, userId: 'someone-else' }, { isAdmin: true, ownUserId: 'me' }, g);
    // Assert
    expect(passengers.mock.calls).toEqual([['me'], ['me'], ['someone-else']]);
  });

  it('offers no masked passenger (an admin buying for another user sees theirs masked)', async () => {
    // Arrange
    const masked = { ...passenger, id: 'm', fullName: 'TEST M****** D****', passportNumber: 'K12****' };
    const g = gateway({ passengers: async () => ok([masked, passenger]) });
    // Act
    const r = await loadPurchase('t', { ...q, userId: 'other' }, { isAdmin: true, ownUserId: 'me' }, g);
    // Assert
    expect(r.ok && r.passengers).toEqual([passenger]);
  });
});

describe('purchaseRedirect', () => {
  const now = new Date('2027-03-10T00:00:00.000Z');

  it('sends the user back when the time is not in the timetable', async () => {
    // Arrange
    const g = gateway({ timetable: async () => ok(['09:00:00']) });
    // Act
    const to = await purchaseRedirect({ date: '10-03-2027', time: '12:00:00', direction: 'WToJ' }, 't', now, g);
    // Assert
    expect(to).toMatch(/^\/schedules\?/);
  });

  it('lets zinc decide when the timetable read fails', async () => {
    // Arrange
    const g = gateway({ timetable: async () => ({ ok: false, problem: failure }) });
    // Act
    const to = await purchaseRedirect({ date: '10-03-2027', time: '12:00:00', direction: 'WToJ' }, 't', now, g);
    // Assert
    expect(to).toBeNull();
  });
});
