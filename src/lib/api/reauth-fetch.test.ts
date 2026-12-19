import { describe, expect, it, vi } from 'vitest';
import { SESSION_ENDED_HEADER } from '@/lib/auth/session-ended';
import { REAUTH_COOLDOWN_MS, reauthWithCooldown, withReauth } from './reauth-fetch';

const reply = (status: number, ended = false) =>
  new Response('{}', { status, headers: ended ? { [SESSION_ENDED_HEADER]: '1' } : {} });

describe('withReauth', () => {
  it('sends the visitor back through sign-in, returning to the current page, when the session is over', async () => {
    // Arrange
    const reauth = vi.fn();
    const f = withReauth(
      vi.fn(async () => reply(401, true)),
      reauth,
      () => '/wallets?tab=1',
    );
    // Act
    const res = await f('/api/zinc/api/v1/User/u1');
    // Assert: the caller still gets the answer, and sign-in starts
    expect(res.status).toBe(401);
    expect(reauth).toHaveBeenCalledWith('/wallets?tab=1');
  });

  it('leaves a plain 401 to the caller (an anonymous visitor is not a stale session)', async () => {
    // Arrange
    const reauth = vi.fn();
    const f = withReauth(
      vi.fn(async () => reply(401)),
      reauth,
      () => '/profile',
    );
    // Act
    await f('/api/zinc/x');
    // Assert
    expect(reauth).not.toHaveBeenCalled();
  });

  it('starts sign-in only once however many calls fail', async () => {
    // Arrange
    const reauth = vi.fn();
    const f = withReauth(
      vi.fn(async () => reply(401, true)),
      reauth,
      () => '/profile',
    );
    // Act
    await Promise.all([f('/a'), f('/b'), f('/c')]);
    // Assert
    expect(reauth).toHaveBeenCalledTimes(1);
  });

  it.each([200, 400, 403, 404, 409, 500, 502])('leaves a %i alone', async status => {
    // Arrange
    const reauth = vi.fn();
    const f = withReauth(
      vi.fn(async () => reply(status, true)),
      reauth,
      () => '/profile',
    );
    // Act
    const res = await f('/api/zinc/x');
    // Assert
    expect(res.status).toBe(status);
    expect(reauth).not.toHaveBeenCalled();
  });
});

describe('reauthWithCooldown', () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };

  it('signs in the first time', () => {
    // Arrange
    const start = vi.fn();
    const go = reauthWithCooldown(start, memory(), () => 1_000_000);
    // Act
    go('/profile');
    // Assert
    expect(start).toHaveBeenCalledWith('/profile');
  });

  it('does not loop: a second attempt right after (a 401 that survived sign-in) is left to the caller', () => {
    // Arrange
    const start = vi.fn();
    let clock = 1_000_000;
    const go = reauthWithCooldown(start, memory(), () => clock);
    go('/profile');
    // Act
    clock += 5_000;
    go('/profile');
    // Assert
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('signs in again once the cooldown has passed', () => {
    // Arrange
    const start = vi.fn();
    let clock = 1_000_000;
    const go = reauthWithCooldown(start, memory(), () => clock);
    go('/profile');
    // Act
    clock += REAUTH_COOLDOWN_MS + 1;
    go('/profile');
    // Assert
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('still signs in when storage is blocked', () => {
    // Arrange
    const start = vi.fn();
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    // Act
    reauthWithCooldown(start, blocked)('/profile');
    // Assert
    expect(start).toHaveBeenCalledTimes(1);
  });
});
