import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));
vi.mock('./gateway', () => ({ zincPurchaseGateway: () => ({}) }));

const { loadPurchase, purchaseRedirect } = await import('./load');
type Gateway = NonNullable<Parameters<typeof loadPurchase>[3]>;

const ok = <T>(data: T) => ({ ok: true as const, data });
const failure = { kind: 'unavailable' as const, code: 'x', status: 503, title: 'Down', message: 'Down' };
const q = { date: '10-03-2027', time: '12:00:00', direction: 'WToJ' as const, userId: 'u' };

function gateway(over: Partial<Gateway> = {}): Gateway {
  return {
    timetable: async () => ok(['12:00:00']),
    passengers: async () => ok([{ id: 'p' }] as never),
    quote: async () => ok({ final: 10 } as never),
    eligibility: async () => ok({ eligible: true, fee: 2 }),
    scheduleOn: async () => ok([]),
    ...over,
  };
}

describe('loadPurchase with an injected gateway', () => {
  it('loads passengers, quote and eligibility for the slot', async () => {
    // Arrange
    const quote = vi.fn(async () => ok({ final: 10 } as never));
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

  it('lets an admin see every saved passenger and a user only their own', async () => {
    // Arrange
    const passengers = vi.fn(async () => ok([] as never));
    const g = gateway({ passengers });
    // Act
    await loadPurchase('t', q, { isAdmin: true, ownUserId: 'me' }, g);
    await loadPurchase('t', q, { isAdmin: false, ownUserId: 'me' }, g);
    // Assert
    expect(passengers.mock.calls).toEqual([[undefined], ['me']]);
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
