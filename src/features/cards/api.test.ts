import { describe, expect, it, vi } from 'vitest';
import { cardApi } from './api';

type Req = { path: string; method?: string; body?: unknown; type?: string };

function client(respond: (r: Req) => unknown) {
  const calls: Req[] = [];
  const request = vi.fn(async (r: Req) => {
    calls.push(r);
    const out = respond(r);
    if (out instanceof Error) throw out;
    return { ok: true, status: 200, statusText: 'OK', data: out, error: null };
  });
  return { api: cardApi({ request } as never), calls };
}

const problem = (status: number) => ({
  ok: false,
  status,
  statusText: 'x',
  data: null,
  error: { type: 'about:blank', title: 'No saved card', status },
});

describe('cardApi', () => {
  it('starts a setup with a JSON POST and maps the amount-0 intent for the hosted page', async () => {
    // Arrange
    const { api, calls } = client(() => ({
      setupId: 's1',
      customerId: 'cus_1',
      intentId: 'int_1',
      clientSecret: 'sec',
      currency: 'SGD',
      countryCode: 'SG',
      setupRef: 'ref',
    }));
    // Act
    const r = await api.setup('failed');
    // Assert
    expect(calls[0]).toMatchObject({ path: '/api/v1/Card/setup', method: 'POST', type: 'application/json' });
    expect(r).toEqual({
      ok: true,
      data: {
        setupId: 's1',
        customerId: 'cus_1',
        intentId: 'int_1',
        clientSecret: 'sec',
        currency: 'SGD',
        countryCode: 'SG',
      },
    });
  });

  it('completes a setup with an empty JSON body (zinc reads the consent from the setup’s intent)', async () => {
    // Arrange
    const { api, calls } = client(() => ({ id: 'c1', status: 'Active', last4: '4242', canReactivate: true }));
    // Act
    const r = await api.complete('sid 1', 'failed');
    // Assert
    expect(calls[0]).toMatchObject({
      path: '/api/v1/Card/setup/sid%201/complete',
      method: 'POST',
      body: {},
      type: 'application/json',
    });
    expect(r.ok && r.data.status).toBe('Active');
  });

  it('reads “no card” (404) as null, not as a failure', async () => {
    // Arrange
    const request = vi.fn(async () => {
      throw problem(404);
    });
    const api = cardApi({ request } as never);
    // Act
    const r = await api.current('failed');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
  });

  it('posts reactivate and removes with DELETE', async () => {
    // Arrange
    const { api, calls } = client(r => (r.method === 'DELETE' ? null : { id: 'c1', status: 'Active' }));
    // Act
    const reactivated = await api.reactivate('failed');
    const removed = await api.remove('failed');
    // Assert
    expect(calls.map(c => `${c.method} ${c.path}`)).toEqual(['POST /api/v1/Card/reactivate', 'DELETE /api/v1/Card']);
    expect(reactivated.ok).toBe(true);
    expect(removed).toEqual({ ok: true, data: null });
  });

  it('keeps zinc’s Problem for a failed call', async () => {
    // Arrange
    const request = vi.fn(async () => {
      throw problem(409);
    });
    const api = cardApi({ request } as never);
    // Act
    const r = await api.reactivate('failed');
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem.status).toBe(409);
  });
});

describe('reactivateWithToken (ARGON-R9-02)', () => {
  it('submits the emailed token to Card/reactivate as an explicit POST', async () => {
    // Arrange
    const request = vi.fn(async (_: unknown) => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      data: { id: 'c1', status: 'Active', last4: '4242' },
      error: null,
    }));
    const api = cardApi({ request } as never);
    // Act
    const r = await api.reactivateWithToken('tok-1', 'failed');
    // Assert
    expect(r.ok && r.data.status).toBe('Active');
    expect(request.mock.calls[0][0]).toMatchObject({
      path: '/api/v1/Card/reactivate',
      method: 'POST',
      body: { token: 'tok-1' },
    });
  });
});
