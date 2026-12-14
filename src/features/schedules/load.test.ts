import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));
vi.mock('./gateway', () => ({ zincSchedulesGateway: () => ({}) }));

const { loadSchedules } = await import('./load');
type Gateway = NonNullable<Parameters<typeof loadSchedules>[4]>;

const ok = <T>(data: T) => ({ ok: true as const, data });
const failure = {
  kind: 'unavailable' as const,
  code: 'x',
  status: 503,
  title: 'Down',
  message: 'Down',
};
const now = new Date('2027-03-10T00:00:00.000Z'); // 08:00 SGT; cutoff 11:00

function gateway(over: Partial<Gateway> = {}): Gateway {
  return {
    daySchedule: async () => ok({ confirmed: true, jToWExcluded: [], wToJExcluded: [] }),
    timetable: async () => ok(['09:00:00', '12:00:00', '15:00:00']),
    queueCounts: async () => ok([{ time: '12:00:00', ticketsNeeded: 2 }]),
    prices: async (_d, _dir, times) => ok(times.map(time => ({ time, baseCost: 10, subtotal: 10, final: 10 }))),
    ...over,
  };
}

describe('loadSchedules with an injected gateway', () => {
  it('builds slots from owned models without touching zinc', async () => {
    // Arrange
    const g = gateway();
    // Act
    const r = await loadSchedules('token', '10-03-2027', 'JToW', now, g);
    // Assert
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.slots.map(s => s.time)).toEqual(['12:00:00', '15:00:00']);
      expect(r.slots[0].count.total).toBe(2);
      expect(r.slotPricingFailed).toBe(false);
    }
  });

  it('returns the typed failure of the first failing read', async () => {
    // Arrange
    const g = gateway({ timetable: async () => ({ ok: false, problem: failure }) });
    // Act
    const r = await loadSchedules('token', '10-03-2027', 'JToW', now, g);
    // Assert
    expect(r).toEqual({ ok: false, problem: failure });
  });

  it('keeps the slots but flags pricing when the batch price call fails', async () => {
    // Arrange
    const g = gateway({ prices: async () => ({ ok: false, problem: failure }) });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // Act
    const r = await loadSchedules('token', '10-03-2027', 'JToW', now, g);
    // Assert
    expect(r.ok && r.slotPricingFailed).toBe(true);
    expect(r.ok && r.slots.every(s => s.price === null)).toBe(true);
  });
});
