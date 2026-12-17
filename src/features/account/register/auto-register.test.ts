import { describe, expect, it, vi } from 'vitest';
import type { Failure } from '@/lib/api/problem';
import { autoRegister } from './auto-register';

const problem = (status: number): Failure => ({
  kind: status === 409 ? 'conflict' : status >= 500 ? 'server' : 'invalid',
  code: 'x',
  status,
  title: 't',
  message: 'm',
});
const fail = (status: number) => Promise.resolve({ ok: false as const, problem: problem(status) });
const good = () => Promise.resolve({ ok: true as const, data: {} });

describe('autoRegister', () => {
  it('creates the derived name straight away', async () => {
    // Arrange
    const create = vi.fn(good);
    // Act
    const r = await autoRegister({ name: 'Tan Ah Kow' }, { create, exists: async () => false });
    // Assert
    expect(r).toEqual({ ok: true, username: 'tan-ah-kow' });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('moves to the next name on a 409 while no user exists yet', async () => {
    // Arrange: the first two names are taken
    const create = vi
      .fn()
      .mockImplementationOnce(() => fail(409))
      .mockImplementationOnce(() => fail(409))
      .mockImplementation(good);
    // Act
    const r = await autoRegister({ name: 'Tan' }, { create, exists: async () => false });
    // Assert
    expect(r).toEqual({ ok: true, username: 'tan-3' });
    expect(create.mock.calls.map(c => c[0])).toEqual(['tan', 'tan-2', 'tan-3']);
  });

  it('a 409 for a user a parallel request just created is success, not a new name', async () => {
    // Arrange
    const create = vi.fn(() => fail(409));
    // Act
    const r = await autoRegister({ name: 'Tan' }, { create, exists: async () => true });
    // Assert
    expect(r).toEqual({ ok: true, username: null });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it.each([400, 401, 500, 503])('stops on a %s and hands back the problem (the form takes over)', async status => {
    // Arrange
    const create = vi.fn(() => fail(status));
    // Act
    const r = await autoRegister({ name: 'Tan' }, { create, exists: async () => false });
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { status } });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('gives up after every candidate is taken', async () => {
    // Arrange
    const create = vi.fn(() => fail(409));
    // Act
    const r = await autoRegister({ name: 'Tan' }, { create, exists: async () => false }, () => 'zzzz');
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { status: 409 } });
    expect(create).toHaveBeenCalledTimes(9);
  });
});
