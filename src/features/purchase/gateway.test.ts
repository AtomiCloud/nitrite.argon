import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/api/server', () => ({ zincApi: () => ({}) }));

const { zincPurchaseGatewayFor } = await import('./gateway');

const ok = (data: unknown) => Promise.resolve({ ok: true, data, status: 200 });
const messages = { passengers: 'p', cost: 'c', priority: 'pr', schedule: 's' };

describe('purchase gateway scheduleOn (ARGON-02)', () => {
  it('maps zinc schedule rows to the schedules-owned model', async () => {
    // Arrange
    const row = { date: '10-03-2027', confirmed: false, jToWExcluded: [], wToJExcluded: null, leaked: 'x' };
    const api = { vScheduleRangeDetail: vi.fn(() => ok([row])) };
    // Act
    const r = await zincPurchaseGatewayFor(api as never, messages).scheduleOn('10-03-2027');
    // Assert
    expect(r).toEqual({
      ok: true,
      data: [{ date: '10-03-2027', confirmed: false, jToWExcluded: [], wToJExcluded: null }],
    });
    expect(api.vScheduleRangeDetail).toHaveBeenCalledWith('10-03-2027', '10-03-2027', '1');
  });
});
