import { describe, expect, it, vi } from 'vitest';
import { getInputs, openStoredDocument, type ApiContext } from './invoice-api';

describe('invoice same-origin transport', () => {
  it('loads through the session proxy without a bearer in browser headers', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    const ctx: ApiContext = { baseUrl: '/api/zinc', accessToken: '', fetch };
    await getInputs(ctx, '08-2026', 'failed');
    expect(fetch.mock.calls[0][0]).toBe('/api/zinc/api/v1.0/Invoice/inputs?Month=08-2026');
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  });

  it('also keeps HTML document calls on the proxy without a bearer', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('<html>Invoice</html>'));
    const ctx: ApiContext = { baseUrl: '/api/zinc', accessToken: '', fetch };
    const present = vi.fn();
    await openStoredDocument(ctx, 'invoice-1', 'C', 'failed', present);
    expect(fetch.mock.calls[0][0]).toBe('/api/zinc/api/v1.0/Invoice/invoice-1/document?suffix=C');
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
    expect(present).toHaveBeenCalledOnce();
  });
});
