import { describe, expect, it, vi } from 'vitest';
import {
  errorMessage,
  getInputs,
  getKtmbFareHistory,
  invoiceUrl,
  issue,
  openStoredDocument,
  preview,
  saveDraft,
  setKtmbFare,
  setPartner,
  setSettings,
  type ApiContext,
} from './invoice-api';
import type { PreviewInvoiceReq, SetInvoicePartnerReq, SetInvoiceSettingsReq, SetKtmbCostReq } from './invoices';

function ctx(res: Response | Error, fetchSpy = vi.fn()): { ctx: ApiContext; fetch: ReturnType<typeof vi.fn> } {
  const f = fetchSpy.mockImplementation(() => (res instanceof Error ? Promise.reject(res) : Promise.resolve(res)));
  return {
    ctx: { baseUrl: 'https://api.example.com', accessToken: 'tok', fetch: f as unknown as typeof fetch },
    fetch: f,
  };
}

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init });

describe('invoiceUrl', () => {
  it('builds against the v1.0 invoice route', () => {
    // Arrange: inputs are inline
    // Act
    const url = invoiceUrl('https://api.example.com', '/inputs', { Month: '08-2026' });
    // Assert
    expect(url).toBe('https://api.example.com/api/v1.0/Invoice/inputs?Month=08-2026');
  });

  it('tolerates a trailing slash on the base', () => {
    // Arrange: inputs are inline
    // Act
    const url = invoiceUrl('https://api.example.com/', '');
    // Assert
    expect(url).toBe('https://api.example.com/api/v1.0/Invoice');
  });

  // An empty value is a real filter to zinc, not an absent one.
  it('omits empty query values rather than sending them blank', () => {
    // Arrange: inputs are inline
    // Act
    const url = invoiceUrl('https://api.example.com', '/inputs', { Month: '' });
    // Assert
    expect(url).toBe('https://api.example.com/api/v1.0/Invoice/inputs');
  });
});

describe('errorMessage', () => {
  // zinc's problem detail carries the actual reason. Falling back to the
  // generic message loses exactly what the operator needs to fix.
  it('prefers the problem detail', async () => {
    // Arrange
    const res = json({ type: 't', title: 'Bad Request', status: 400, detail: 'DueDate cannot be before IssueDate' });
    // Act
    const message = await errorMessage(res, 'generic');
    // Assert
    expect(message).toBe('DueDate cannot be before IssueDate');
  });

  it('falls back to the title when there is no detail', async () => {
    // Arrange
    const res = json({ type: 't', title: 'Conflict', status: 409 });
    // Act
    const message = await errorMessage(res, 'generic');
    // Assert
    expect(message).toBe('Conflict');
  });

  it('falls back to the generic message on a non-JSON body', async () => {
    // Arrange
    const res = new Response('<html>502</html>', { status: 502 });
    // Act
    const message = await errorMessage(res, 'generic');
    // Assert
    expect(message).toBe('generic');
  });

  it('falls back to the generic message on an empty body', async () => {
    // Arrange
    const res = new Response(null, { status: 500 });
    // Act
    const message = await errorMessage(res, 'generic');
    // Assert
    expect(message).toBe('generic');
  });
});

describe('requests', () => {
  it('sends the bearer and asks for problem details', async () => {
    // Arrange
    const { ctx: c, fetch } = ctx(json({ month: '08-2026' }));
    // Act
    await getInputs(c, '08-2026', 'failed');
    // Assert
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.example.com/api/v1.0/Invoice/inputs?Month=08-2026');
    expect(init.headers.Authorization).toBe('Bearer tok');
    // The JSON entries are load-bearing: zinc emits a problem body only when
    // the Accept list admits JSON.
    expect(init.headers.Accept).toContain('application/problem+json');
  });

  it('sets a JSON content type only when there is a body', async () => {
    // Arrange
    const { ctx: c, fetch } = ctx(json({}));
    // Act
    await issue(c, 'abc', 'failed');
    // Assert
    expect(fetch.mock.calls[0][1].headers['Content-Type']).toBeUndefined();

    // Arrange
    const { ctx: c2, fetch: f2 } = ctx(json({}));
    // Act
    await preview(c2, {} as PreviewInvoiceReq, 'failed');
    // Assert
    expect(f2.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
  });

  it('posts the draft to the drafts route', async () => {
    // Arrange
    const { ctx: c, fetch } = ctx(json({ id: 'x' }));
    const req = {
      periodMonth: '01-08-2026',
      seq: '0801',
      ticketBasis: 'statusToday',
      issueDate: '02-09-2026',
      dueDate: '16-09-2026',
      inputs: {} as PreviewInvoiceReq,
    };
    // Act
    await saveDraft(c, req, 'failed');
    // Assert
    expect(fetch.mock.calls[0][0]).toBe('https://api.example.com/api/v1.0/Invoice/drafts');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(req);
  });

  it('posts new terms to the settings route', async () => {
    // Arrange
    const { ctx: c, fetch } = ctx(json({ id: 'x' }));
    const req: SetInvoiceSettingsReq = {
      marketingSharePct: 50,
      infrastructure: 500,
      recoveryPerBoost: 10,
      recoveryPerTicket: 3,
      effectiveAt: null,
    };
    // Act
    await setSettings(c, req, 'failed');
    // Assert
    expect(fetch.mock.calls[0][0]).toBe('https://api.example.com/api/v1.0/Invoice/settings');
    expect(fetch.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(req);
  });

  it('posts a partner change to the partners route', async () => {
    // Arrange
    const { ctx: c, fetch } = ctx(json({ id: 'x' }));
    const req: SetInvoicePartnerReq = {
      suffix: 'C',
      name: 'CLEON',
      roundingPreference: 'down',
      active: true,
      position: 0,
      effectiveAt: '2026-10-31T16:00:00.000Z',
    };
    // Act
    await setPartner(c, req, 'failed');
    // Assert
    expect(fetch.mock.calls[0][0]).toBe('https://api.example.com/api/v1.0/Invoice/settings/partners');
    expect(fetch.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(req);
  });

  it('returns the parsed body on success', async () => {
    // Arrange
    const { ctx: c } = ctx(json({ month: '08-2026', grossDeposits: 70413 }));
    // Act
    const r = await getInputs(c, '08-2026', 'failed');
    // Assert
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.grossDeposits).toBe(70413);
  });
});

describe('failures', () => {
  // A 401 means the bearer the client believed was live was rejected. A toast
  // would strand the operator on a dead button; the caller re-authenticates.
  it('flags a 401 as needing re-authentication, not as an error message', async () => {
    // Arrange
    const { ctx: c } = ctx(new Response(null, { status: 401 }));
    // Act
    const r = await getInputs(c, '08-2026', 'failed');
    // Assert
    expect(r).toMatchObject({ ok: false, reauth: true });
  });

  it('surfaces the servers reason on a rejected request', async () => {
    // Arrange
    const { ctx: c } = ctx(
      json(
        { type: 't', title: 'Conflict', status: 409, detail: 'tickets attested 5625 but computes to 5265' },
        { status: 409 },
      ),
    );
    // Act
    const r = await preview(c, {} as PreviewInvoiceReq, 'failed');
    // Assert
    expect(r).toEqual({ ok: false, message: 'tickets attested 5625 but computes to 5265' });
  });

  it('does not throw when the network is down', async () => {
    // Arrange
    const { ctx: c } = ctx(new TypeError('Failed to fetch'));
    // Act
    const r = await getInputs(c, '08-2026', 'could not reach the API');
    // Assert
    expect(r).toEqual({ ok: false, message: 'could not reach the API' });
  });
});

describe('openStoredDocument', () => {
  it('asks for HTML and hands the blob to the presenter', async () => {
    // Arrange
    const present = vi.fn();
    const { ctx: c, fetch } = ctx(new Response('<html>invoice</html>', { status: 200 }));
    // Act
    const r = await openStoredDocument(c, 'inv-1', 'C', 'failed', present);
    // Assert
    expect(r.ok).toBe(true);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.example.com/api/v1.0/Invoice/inv-1/document?suffix=C');
    expect(init.headers.Accept).toContain('text/html');
    expect(present).toHaveBeenCalledOnce();
  });

  it('escapes the partner suffix', async () => {
    // Arrange
    const { ctx: c, fetch } = ctx(new Response('<html></html>'));
    // Act
    await openStoredDocument(c, 'inv-1', 'A&B', 'failed', vi.fn());
    // Assert
    expect(fetch.mock.calls[0][0]).toContain('suffix=A%26B');
  });

  // A 404 here is a real answer: the partner may not have been on the
  // partnership that month. It must reach the operator, not open a blank tab.
  it('does not present anything when the document is missing', async () => {
    // Arrange
    const present = vi.fn();
    const { ctx: c } = ctx(
      json({ type: 't', title: 'Not Found', status: 404, detail: "no partner with suffix 'X'" }, { status: 404 }),
    );
    // Act
    const r = await openStoredDocument(c, 'inv-1', 'X', 'failed', present);
    // Assert
    expect(r).toEqual({ ok: false, message: "no partner with suffix 'X'" });
    expect(present).not.toHaveBeenCalled();
  });
});

describe('KTMB fare', () => {
  // The fare is a Booking endpoint, not an Invoice one — the wrong prefix
  // would 404 and leave September blocked with no visible reason.
  it('reads the history from the Booking controller', async () => {
    // Arrange
    const { ctx: c, fetch } = ctx(json([]));
    // Act
    const r = await getKtmbFareHistory(c, 'failed');
    // Assert
    expect(r).toEqual({ ok: true, value: [] });
    expect(fetch.mock.calls[0][0]).toBe('https://api.example.com/api/v1.0/Booking/ktmb-cost/history');
    expect(fetch.mock.calls[0][1].method).toBe('GET');
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
  });

  it('posts one fare row with the body unchanged', async () => {
    // Arrange
    const req: SetKtmbCostReq = { direction: 'WToJ', cost: 16.15, effectiveAt: '2026-08-31T16:00:00.000Z' };
    const { ctx: c, fetch } = ctx(json({ id: 'x', ...req, createdAt: '2026-10-09T00:00:00Z' }));
    // Act
    await setKtmbFare(c, req, 'failed');
    // Assert
    expect(fetch.mock.calls[0][0]).toBe('https://api.example.com/api/v1.0/Booking/ktmb-cost');
    expect(fetch.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(req);
  });

  it('surfaces zinc’s reason when the fare is rejected', async () => {
    // Arrange
    const { ctx: c } = ctx(
      json({ type: 't', title: 'Bad', status: 400, detail: 'Cost must be between 0 and 10000' }, { status: 400 }),
    );
    // Act
    const r = await setKtmbFare(c, { direction: 'JToW', cost: 1, effectiveAt: null }, 'failed');
    // Assert
    expect(r).toEqual({
      ok: false,
      message: 'Cost must be between 0 and 10000',
    });
  });
});
