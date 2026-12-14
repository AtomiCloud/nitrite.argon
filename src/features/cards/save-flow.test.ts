import { describe, expect, it, vi } from 'vitest';
import type { CardApi } from './api';
import type { SavedCard } from './model';
import { finishSetup } from './save-flow';

const m = { complete: 'complete failed', poll: 'poll failed', notActive: 'not active', timeout: 'timed out' };
const card = (status: SavedCard['status'], extra: Partial<SavedCard> = {}): SavedCard => ({
  id: 'c1',
  status,
  brand: 'visa',
  last4: '4242',
  expMonth: 12,
  expYear: 2030,
  invalidReason: null,
  canReactivate: true,
  ...extra,
});
const sleep = vi.fn(async () => {});

function api(complete: SavedCard, ...polls: (SavedCard | null)[]): CardApi {
  const queue = [...polls];
  return {
    current: vi.fn(async () => ({ ok: true as const, data: queue.shift() ?? null })),
    setup: vi.fn(),
    complete: vi.fn(async () => ({ ok: true as const, data: complete })),
    remove: vi.fn(),
    reactivate: vi.fn(),
  } as unknown as CardApi;
}

describe('finishSetup', () => {
  it('returns at once when complete already activated the card', async () => {
    // Arrange
    const a = api(card('Active'));
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep });
    // Assert
    expect(r.ok).toBe(true);
    expect(a.complete).toHaveBeenCalledWith('s1', 'cst_1', m.complete);
    expect(a.current).not.toHaveBeenCalled();
  });

  it('polls GET Card until the card is Active', async () => {
    // Arrange
    const a = api(card('Pending'), card('Pending'), card('Active'));
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep, delayMs: 5 });
    // Assert
    expect(r.ok && r.data.status).toBe('Active');
    expect(a.current).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(5);
  });

  it('fails when the card comes back Invalid, with zinc’s reason', async () => {
    // Arrange
    const a = api(card('Invalid', { invalidReason: 'verification_failed' }));
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep });
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem.message).toContain('verification_failed');
  });

  it('times out after the poll budget', async () => {
    // Arrange
    const a = api(card('Pending'), card('Pending'), card('Pending'));
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep, attempts: 2 });
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem.message).toContain('timed out');
  });

  it('stops on a failed complete call', async () => {
    // Arrange
    const a = api(card('Active'));
    (a.complete as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      problem: { kind: 'conflict', code: 'x', status: 409, title: 't', message: 'nope' },
    });
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep });
    // Assert
    expect(r.ok).toBe(false);
    expect(a.current).not.toHaveBeenCalled();
  });
});
