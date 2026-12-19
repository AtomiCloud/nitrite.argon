import { describe, expect, it, vi } from 'vitest';
import { withReauth } from './reauth-fetch';

const reply = (status: number) => new Response('{}', { status });

describe('withReauth', () => {
  it('sends the visitor back through sign-in, returning to the current page, when zinc says 401', async () => {
    // Arrange
    const reauth = vi.fn();
    const f = withReauth(
      vi.fn(async () => reply(401)),
      reauth,
      () => '/wallets?tab=1',
    );
    // Act
    const res = await f('/api/zinc/api/v1/User/u1');
    // Assert: the caller still gets the answer, and sign-in starts once
    expect(res.status).toBe(401);
    expect(reauth).toHaveBeenCalledWith('/wallets?tab=1');
  });

  it('starts sign-in only once however many calls fail', async () => {
    // Arrange
    const reauth = vi.fn();
    const f = withReauth(
      vi.fn(async () => reply(401)),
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
      vi.fn(async () => reply(status)),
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
