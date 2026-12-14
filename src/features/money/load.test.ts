import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));
const { list, detail } = vi.hoisted(() => ({ list: vi.fn(), detail: vi.fn() }));
vi.mock('@/lib/api/server', () => ({ zincApi: () => ({ vWithdrawalDetail: list, vWithdrawalDetail2: detail }) }));
import { loadFees, loadWithdrawals, loadWithdrawal, loadWithdrawalsFrom } from './load';
const success = (data: unknown) => ({ ok: true, data });
const wirePrincipal = (id: unknown) => ({
  id,
  createAt: '2026-12-01T00:00:00Z',
  status: { status: 'Pending' },
  record: { amount: 5, payNowNumber: null, method: 'PayNow' },
  complete: { completedAt: '2026-12-01T00:00:00Z' },
});
const wireWithdrawal = (id: string) => ({
  principal: wirePrincipal(id),
  user: { id: 'u' },
  completer: {},
  wallet: { id: 'w', usable: 0, withdrawReserve: 0, bookingReserve: 0 },
  refunds: [],
});
describe('withdrawals server loading', () => {
  beforeEach(() => vi.resetAllMocks());
  it('fetches 100-row chunks and stops at a short page, using all applied filters', async () => {
    // Arrange
    list
      .mockResolvedValueOnce(success(Array.from({ length: 100 }, (_, id) => wirePrincipal(id))))
      .mockResolvedValueOnce(success([wirePrincipal(100)]));
    // Act
    const r = await loadWithdrawals(
      'sandbox',
      'id=wd&userId=me&completerId=staff&min=1.5&max=20&status=Pending&after=01-12-2026&before=31-12-2026',
    );
    // Assert
    expect(r.ok && r.data.length).toBe(101);
    expect(list).toHaveBeenCalledTimes(2);
    expect(list.mock.calls[0]).toEqual([
      '1',
      {
        Id: 'wd',
        UserId: 'me',
        CompleterId: 'staff',
        Min: 1.5,
        Max: 20,
        Status: 'Pending',
        After: '01-12-2026',
        Before: '31-12-2026',
        Limit: 100,
        Skip: 0,
      },
    ]);
    expect(list.mock.calls[1][1].Skip).toBe(100);
  });
  it('bounds a full history to 5000 rows and 50 requests', async () => {
    // Arrange
    list.mockResolvedValue(success(Array.from({ length: 100 }, (_, id) => wirePrincipal(id))));
    // Act
    const r = await loadWithdrawals('sandbox', '');
    // Assert
    expect(r.ok && r.data.length).toBe(5000);
    expect(list).toHaveBeenCalledTimes(50);
    const lastSkip = list.mock.calls.at(-1)?.[1].Skip;
    expect(lastSkip).toBe(4900);
  });
  it('propagates an API problem from a later chunk instead of showing a partial ledger', async () => {
    // Arrange
    const error = {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/validation_error',
      title: 'Bad filter',
      status: 400,
      detail: 'Invalid amount',
    };
    list
      .mockResolvedValueOnce(success(Array(100).fill(wirePrincipal('x'))))
      .mockResolvedValueOnce({ ok: false, error });
    // Act
    const r = await loadWithdrawals('sandbox', 'min=abc');
    // Assert
    expect(r).toMatchObject({
      ok: false,
      problem: { kind: 'invalid', code: 'validation_error', message: 'Invalid amount', status: 400 },
    });
    expect(list.mock.calls[0][1].Min).toBeNaN();
  });
  it('ignores client search/page and omits blank applied filters', async () => {
    // Arrange
    list.mockResolvedValue(success([]));
    // Act
    await loadWithdrawals('sandbox', 'search=unmatched&page=9&userId=%20');
    // Assert
    expect(list.mock.calls[0][1]).toMatchObject({ UserId: undefined, Limit: 100, Skip: 0 });
    expect(list.mock.calls[0][1]).not.toHaveProperty('Search');
  });
  it('passes an ownership scope to detail and leaves administrators unscoped', async () => {
    // Arrange
    detail.mockResolvedValue(success(wireWithdrawal('wd')));
    // Act
    await loadWithdrawal('sandbox', 'wd', 'me');
    await loadWithdrawal('sandbox', 'wd');
    // Assert
    expect(detail.mock.calls).toEqual([
      ['wd', '1', { userId: 'me' }],
      ['wd', '1', { userId: undefined }],
    ]);
  });
});

describe('money loaders with an injected gateway', () => {
  const failure = { kind: 'unavailable' as const, code: 'x', status: 503, title: 'Down', message: 'Down' };

  it('loads both fees and nulls the one that failed', async () => {
    // Arrange
    const fee = vi.fn(async (type: string) =>
      type === 'Deposit' ? { ok: true as const, data: { percentage: 1 } } : { ok: false as const, problem: failure },
    );
    // Act
    const r = await loadFees('t', { fee } as never);
    // Assert
    expect(r).toEqual({ deposit: { percentage: 1 }, withdrawal: null });
  });

  it('chunks withdrawals through the gateway with feature-cased filters', async () => {
    // Arrange
    const withdrawals = vi.fn(async () => ({ ok: true as const, data: [{ id: 'w' }] }));
    // Act
    const r = await loadWithdrawalsFrom({ withdrawals } as never, 'userId=me&min=2.5');
    // Assert
    expect(r).toEqual({ ok: true, data: [{ id: 'w' }] });
    expect(withdrawals).toHaveBeenCalledWith(expect.objectContaining({ userId: 'me', min: 2.5, limit: 100, skip: 0 }));
  });
});
