import { describe, expect, it, vi } from 'vitest';
import { NO_FEATURES } from './model';

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
const { zincCardGatewayFor, requireFeature } = await import('./gateway');

function gateway(handler: (path: string) => unknown) {
  const request = vi.fn(async ({ path }: { path: string }) => {
    const out = handler(path);
    if (out instanceof Error) throw out;
    return { ok: true, status: 200, statusText: 'OK', data: out, error: null };
  });
  return zincCardGatewayFor({ request } as never, 'failed');
}

describe('zincCardGatewayFor', () => {
  it('reads the payment features', async () => {
    // Arrange
    const g = gateway(() => ({
      cardEnabled: true,
      walletTopUp: false,
      walletWithdrawal: false,
      walletPurchase: false,
      cardBookings: true,
    }));
    // Act
    const f = await g.features();
    // Assert
    expect(f).toMatchObject({ card: true, cardBookings: true, walletTopUp: false });
  });

  it('hides everything when zinc cannot answer', async () => {
    // Arrange
    const request = vi.fn(async () => {
      throw new Error('network down');
    });
    const g = zincCardGatewayFor({ request } as never, 'failed');
    // Act
    const f = await g.features();
    // Assert
    expect(f).toEqual(NO_FEATURES);
  });

  it('reads the current card, and null for a 404', async () => {
    // Arrange
    const found = gateway(() => ({ id: 'c1', status: 'Active', last4: '4242' }));
    const request = vi.fn(async () => {
      throw {
        ok: false,
        status: 404,
        statusText: 'x',
        data: null,
        error: { type: 'about:blank', title: 'No saved card', status: 404 },
      };
    });
    const none = zincCardGatewayFor({ request } as never, 'failed');
    // Act
    const a = await found.current();
    const b = await none.current();
    // Assert
    expect(a.ok && a.data?.last4).toBe('4242');
    expect(b).toEqual({ ok: true, data: null });
  });
});

describe('requireFeature', () => {
  it('is exported for the page guards', () => {
    // Arrange: the module is imported at the top
    // Act
    const fn = requireFeature;
    // Assert
    expect(fn).toBeTypeOf('function');
  });
});

describe('reactivation preview (ARGON-R9-02)', () => {
  it('reads the card behind the token with a GET and maps it to the owned model', async () => {
    // Arrange
    const request = vi.fn(async (_: unknown) => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      data: { brand: 'visa', last4: '4242', expMonth: 12, expYear: 2030, extra: 1 },
      error: null,
    }));
    const g = zincCardGatewayFor({ request } as never, 'failed');
    // Act
    const r = await g.preview('tok-1');
    // Assert
    expect(r).toEqual({ ok: true, data: { brand: 'visa', last4: '4242', expMonth: 12, expYear: 2030 } });
    expect(request.mock.calls[0][0]).toMatchObject({
      path: '/api/v1/Card/reactivate/preview',
      method: 'GET',
      query: { token: 'tok-1' },
    });
  });
});
