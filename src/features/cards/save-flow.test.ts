import { describe, expect, it, vi } from 'vitest';
import type { CardApi } from './api';
import type { SavedCard } from './model';
import { completeSetup } from './save-flow';

const m = { complete: 'complete failed', poll: 'poll failed', notActive: 'not active' };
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

const problem = (over: Record<string, unknown> = {}) => ({
  ok: false as const,
  problem: {
    kind: 'conflict' as const,
    code: 'card_problem',
    status: 409,
    title: 'Card Problem',
    message: 'The card is not verified yet',
    payload: { type: 'cardRefusal' as const, refusal: 'Conflict', code: 'consent_not_verified' },
    ...over,
  },
});
const pending = problem();

/** complete() answers in order; GET Card answers from `polls` */
function seq(completes: unknown[], polls: (SavedCard | null)[] = []): CardApi {
  const c = [...completes];
  const p = [...polls];
  return {
    current: vi.fn(async () => ({ ok: true as const, data: p.shift() ?? null })),
    complete: vi.fn(async () => c.shift()),
  } as unknown as CardApi;
}
const ok = (c: SavedCard) => ({ ok: true as const, data: c });

describe('completeSetup (the return from Airwallex’s hosted page)', () => {
  it('completes with the setup id only (no consent) and returns the Active card at once', async () => {
    // Arrange
    const a = seq([ok(card('Active'))]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep });
    // Assert
    expect(r).toEqual({ kind: 'saved', card: card('Active') });
    expect(a.complete).toHaveBeenCalledWith('s1', m.complete);
    expect(a.current).not.toHaveBeenCalled();
  });

  it('retries the same setup after a 409 consent_not_verified, then saves', async () => {
    // Arrange
    const a = seq([pending, pending, ok(card('Active'))]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep, pendingDelayMs: 7 });
    // Assert
    expect(r.kind).toBe('saved');
    expect(a.complete).toHaveBeenCalledTimes(3);
    expect(a.complete).toHaveBeenNthCalledWith(3, 's1', m.complete);
    expect(sleep).toHaveBeenCalledWith(7);
  });

  it('answers "pending" (still confirming) when zinc stays 409 past the bound', async () => {
    // Arrange: 3 retries by default = 4 calls
    const a = seq([pending, pending, pending, pending, pending]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep });
    // Assert
    expect(r).toEqual({ kind: 'pending' });
    expect(a.complete).toHaveBeenCalledTimes(4);
  });

  it.each([
    ['400 consent_not_verified: the card could not be verified', problem({ status: 400 })],
    [
      '400 setup_mismatch',
      problem({ status: 400, payload: { type: 'cardRefusal', refusal: 'x', code: 'setup_mismatch' } }),
    ],
    [
      '409 setup_not_pending (an older setup)',
      problem({ payload: { type: 'cardRefusal', refusal: 'x', code: 'setup_not_pending' } }),
    ],
    ['404 setup_not_found', problem({ status: 404, kind: 'not-found', code: 'setup_not_found', payload: undefined })],
    ['a 409 that is not a card Problem', problem({ code: 'entity_conflict', payload: undefined })],
  ])('fails at once on %s (no retry)', async (_n, refusal) => {
    // Arrange
    const a = seq([refusal]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep });
    // Assert
    expect(r.kind).toBe('failed');
    expect(a.complete).toHaveBeenCalledTimes(1);
  });

  it('polls GET Card while the returned card is Pending, until Active', async () => {
    // Arrange
    const a = seq([ok(card('Pending'))], [card('Pending'), card('Active')]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep, pollDelayMs: 5 });
    // Assert
    expect(r.kind === 'saved' && r.card.status).toBe('Active');
    expect(a.current).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(5);
  });

  it('fails when the card comes back Invalid, with zinc’s reason', async () => {
    // Arrange
    const a = seq([ok(card('Invalid', { invalidReason: 'verification_failed' }))]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep });
    // Assert
    expect(r.kind).toBe('failed');
    if (r.kind === 'failed') expect(r.problem.message).toContain('verification_failed');
  });

  it('never accepts the previous Active card during a replacement', async () => {
    // Arrange: the requested card is c-new (Pending); GET Card still shows the old Active c-old
    const old = card('Active', { id: 'c-old' });
    const a = seq([ok(card('Pending', { id: 'c-new' }))], [old, old, card('Active', { id: 'c-new' })]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep });
    // Assert
    expect(r.kind === 'saved' && r.card.id).toBe('c-new');
    expect(a.current).toHaveBeenCalledTimes(3);
  });

  it('answers "pending" rather than accepting the previous card when the requested one never appears', async () => {
    // Arrange
    const old = card('Active', { id: 'c-old' });
    const a = seq([ok(card('Pending', { id: 'c-new' }))], [old, old, old, old]);
    // Act
    const r = await completeSetup(a, 's1', m, { sleep, pollAttempts: 3 });
    // Assert
    expect(r).toEqual({ kind: 'pending' });
  });

  it('fails when GET Card itself fails', async () => {
    // Arrange
    const a = seq([ok(card('Pending'))]);
    (a.current as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, problem: pending.problem });
    // Act
    const r = await completeSetup(a, 's1', m, { sleep });
    // Assert
    expect(r.kind).toBe('failed');
  });
});
