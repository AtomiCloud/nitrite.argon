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

describe('finishSetup with zinc’s pending-consent Problem (ARGON-R9-01)', () => {
  const pending = {
    ok: false as const,
    problem: {
      kind: 'conflict' as const,
      code: 'card_problem',
      status: 409,
      title: 'Card Problem',
      message: 'The card is not verified yet',
      payload: { type: 'cardRefusal' as const, refusal: 'Conflict', code: 'consent_not_verified' },
    },
  };

  function seq(completes: unknown[], polls: (SavedCard | null)[] = []): CardApi {
    const c = [...completes];
    const p = [...polls];
    return {
      current: vi.fn(async () => ({ ok: true as const, data: p.shift() ?? null })),
      complete: vi.fn(async () => c.shift()),
    } as unknown as CardApi;
  }

  it('retries the same setup and consent after a 409 consent_not_verified, then succeeds', async () => {
    // Arrange
    const a = seq([pending, pending, { ok: true, data: card('Active') }]);
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep });
    // Assert
    expect(r.ok && r.data.status).toBe('Active');
    expect(a.complete).toHaveBeenCalledTimes(3);
    expect(a.complete).toHaveBeenNthCalledWith(3, 's1', 'cst_1', m.complete);
    expect(a.current).not.toHaveBeenCalled();
  });

  it('stops with the timeout when the consent stays pending past the bound', async () => {
    // Arrange
    const a = seq([pending, pending, pending, pending]);
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep, attempts: 2 });
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem.message).toContain('timed out');
    expect(a.complete).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['another card Problem code', { ...pending.problem, payload: { ...pending.problem.payload, code: 'setup_limit' } }],
    ['a 409 that is not a card Problem', { ...pending.problem, code: 'entity_conflict', payload: undefined }],
    ['a pending-looking code on another status', { ...pending.problem, status: 400 }],
  ])('does not retry %s', async (_n, problem) => {
    // Arrange
    const a = seq([{ ok: false, problem }]);
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep });
    // Assert
    expect(r.ok).toBe(false);
    expect(a.complete).toHaveBeenCalledTimes(1);
  });

  it('never accepts the previous Active card during a replacement', async () => {
    // Arrange: the requested card is c-new (Pending); GET Card still shows the old Active c-old
    const old = card('Active', { id: 'c-old' });
    const a = seq([{ ok: true, data: card('Pending', { id: 'c-new' }) }], [old, old, card('Active', { id: 'c-new' })]);
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep });
    // Assert
    expect(r.ok && r.data.id).toBe('c-new');
    expect(a.current).toHaveBeenCalledTimes(3);
  });

  it('times out rather than accepting the previous card when the requested one never appears', async () => {
    // Arrange
    const old = card('Active', { id: 'c-old' });
    const a = seq([{ ok: true, data: card('Pending', { id: 'c-new' }) }], [old, old, old, old]);
    // Act
    const r = await finishSetup(a, 's1', 'cst_1', m, { sleep, attempts: 3 });
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem.message).toContain('timed out');
  });
});
