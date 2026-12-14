import { describe, expect, it, vi } from 'vitest';
import {
  buildExportQuery,
  buildExportUrl,
  exportErrorMessage,
  fallbackExportFilename,
  filenameFromContentDisposition,
  OBJECT_URL_REVOKE_DELAY_MS,
  requestWithdrawalExport,
  triggerBlobDownload,
  withdrawalFiltersFromUrl,
  type WithdrawalExportFilters,
  type WithdrawalExportMessages,
} from './withdrawal-export';

describe('withdrawalFiltersFromUrl', () => {
  // The list loader and the export both read filters through this, so a
  // divergence here would silently export a different set of rows than the
  // table shows — the worst possible failure for a tax document.
  it('maps every url search param to its zinc filter key', () => {
    // Arrange
    const url = new URL(
      'https://argon.example.com/withdrawals?id=w-1&userId=u-1&completerId=c-1&min=10&max=20&status=Pending&before=31-12-2026&after=01-01-2026',
    );
    // Act
    const filters = withdrawalFiltersFromUrl(url);
    // Assert
    expect(filters).toEqual({
      Id: 'w-1',
      UserId: 'u-1',
      CompleterId: 'c-1',
      Min: '10',
      Max: '20',
      Status: 'Pending',
      Before: '31-12-2026',
      After: '01-01-2026',
    });
  });

  it('trims values so the table and the export cannot disagree', () => {
    // Arrange
    // zinc does not trim, so a padded value is a real filter to it. If only
    // one consumer trimmed, `?userId=+` would render an empty table while the
    // export downloaded every withdrawal in the system.
    const url = new URL('https://argon.example.com/withdrawals?userId=+++u-1+++&completerId=+&min=++');
    // Act
    const filters = withdrawalFiltersFromUrl(url);
    const query = buildExportQuery(withdrawalFiltersFromUrl(url));
    // Assert
    expect(filters).toMatchObject({ UserId: 'u-1', CompleterId: '', Min: '' });
    // A whitespace-only filter collapses to "absent" for both consumers: the
    // export omits it, and the loader's `.length == 0` check sends undefined.
    expect(query).toBe('UserId=u-1');
  });

  it('yields empty strings for absent params rather than dropping keys', () => {
    // Arrange: inputs are inline
    // Act
    const filters = withdrawalFiltersFromUrl(new URL('https://argon.example.com/withdrawals'));
    const query = buildExportQuery(filters);
    // Assert
    expect(Object.keys(filters).sort()).toEqual(
      ['After', 'Before', 'CompleterId', 'Id', 'Max', 'Min', 'Status', 'UserId'].sort(),
    );
    expect(Object.values(filters).every(v => v === '')).toBe(true);
    // An all-empty filter set must produce an unfiltered export, not a
    // request that filters on empty strings.
    expect(query).toBe('');
  });
});

const messages: WithdrawalExportMessages = {
  forbidden: 'forbidden copy',
  unavailable: 'unavailable copy',
  failed: 'failed copy',
};

describe('buildExportQuery', () => {
  it('passes all eight supported filters in the zinc casing and stable order', () => {
    // Arrange: inputs are inline
    // Act
    const query = buildExportQuery({
      Id: 'w-1',
      UserId: 'user 1',
      CompleterId: 'c-1',
      Min: '10.50',
      Max: '20',
      Status: 'Pending',
      Before: '31-12-2026',
      After: '01-01-2026',
    });
    // Assert
    expect(query).toBe(
      'Id=w-1&UserId=user+1&CompleterId=c-1&Min=10.5&Max=20&Status=Pending&Before=31-12-2026&After=01-01-2026',
    );
  });

  it('omits empty, whitespace-only, Limit, and Skip values', () => {
    // Arrange
    const filters: WithdrawalExportFilters & { Limit: string; Skip: string } = {
      Id: '',
      UserId: '   ',
      CompleterId: undefined,
      Min: '',
      Max: '',
      Status: 'Completed',
      Before: ' ',
      After: undefined,
      Limit: '100',
      Skip: '0',
    };
    // Act
    const query = buildExportQuery(filters);
    // Assert
    expect(query).toBe('Status=Completed');
  });

  it('forwards an unparseable Min/Max as NaN rather than dropping the bound', () => {
    // Arrange: inputs are inline
    // The list loader sends parseFloat(min) — i.e. NaN — so zinc rejects the
    // table request. Silently dropping the bound here would let the export
    // succeed UNFILTERED against a table that errored, handing someone a
    // wider ledger than the screen they exported it from.
    // Act
    const minQuery = buildExportQuery({ Min: 'not-a-number' });
    const maxQuery = buildExportQuery({ Max: 'also-bad' });
    // Assert
    expect(minQuery).toBe('Min=NaN');
    expect(maxQuery).toBe('Max=NaN');
  });

  it('trims and URL-encodes values', () => {
    // Arrange: inputs are inline
    // Act
    const query = buildExportQuery({ UserId: '  a b&c  ' });
    // Assert
    expect(query).toBe('UserId=a+b%26c');
  });
});

describe('buildExportUrl', () => {
  it('appends the export path to the base url and accepts a trailing slash', () => {
    // Arrange: inputs are inline
    // Act
    const withoutSlash = buildExportUrl('https://api.example.com', {});
    const withSlash = buildExportUrl('https://api.example.com/', {});
    // Assert
    expect(withoutSlash).toBe('https://api.example.com/api/v1.0/Withdrawal/export');
    expect(withSlash).toBe('https://api.example.com/api/v1.0/Withdrawal/export');
  });

  it('appends the encoded query when filters are present', () => {
    // Arrange: inputs are inline
    // Act
    const url = buildExportUrl('https://api.example.com', { UserId: 'u-1' });
    // Assert
    expect(url).toBe('https://api.example.com/api/v1.0/Withdrawal/export?UserId=u-1');
  });
});

describe('filenameFromContentDisposition', () => {
  it('returns null for a missing header', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = filenameFromContentDisposition(null);
    const fromUndefined = filenameFromContentDisposition(undefined);
    // Assert
    expect(fromNull).toBeNull();
    expect(fromUndefined).toBeNull();
  });

  it('reads quoted and bare filenames', () => {
    // Arrange: inputs are inline
    // Act
    const quoted = filenameFromContentDisposition('attachment; filename="withdrawals-2026.csv"');
    const bare = filenameFromContentDisposition('attachment; filename=withdrawals.csv');
    // Assert
    expect(quoted).toBe('withdrawals-2026.csv');
    expect(bare).toBe('withdrawals.csv');
  });

  it('prefers a decodable RFC 5987 filename over the plain fallback', () => {
    // Arrange: inputs are inline
    // Act
    const name = filenameFromContentDisposition(
      `attachment; filename="fallback.csv"; filename*=UTF-8''withdrawals%20%E2%82%AC.csv`,
    );
    // Assert
    expect(name).toBe('withdrawals €.csv');
  });

  it('falls back to a quoted name when the extended form is unusable', () => {
    // Arrange: inputs are inline
    // Act
    const name = filenameFromContentDisposition(`attachment; filename="ok.csv"; filename*=UTF-8''`);
    // Assert
    expect(name).toBe('ok.csv');
  });

  it('accepts an RFC 5987 language tag and a non-UTF-8 charset', () => {
    // Arrange: inputs are inline
    // The language tag is optional but legal; a parser that only matched the
    // empty-language UTF-8 form would drop the server-chosen name entirely
    // when the header carries no plain `filename=` alongside it.
    // Act
    const withLanguageTag = filenameFromContentDisposition(`attachment; filename*=UTF-8'en'withdrawals-2026.csv`);
    const latin1 = filenameFromContentDisposition(`attachment; filename*=ISO-8859-1''ledger.csv`);
    // Assert
    expect(withLanguageTag).toBe('withdrawals-2026.csv');
    expect(latin1).toBe('ledger.csv');
  });

  it('keeps the raw value when the extended form has a malformed escape', () => {
    // Arrange: inputs are inline
    // decodeURIComponent throws on a truncated percent-escape; the name is
    // still better than nothing once sanitised.
    // Act
    const name = filenameFromContentDisposition(`attachment; filename*=UTF-8''ledger%E0%A4.csv`);
    // Assert
    expect(name).toBe('ledger%E0%A4.csv');
  });

  it('sanitises path separators and control characters', () => {
    // Arrange: inputs are inline
    // Act
    const withSeparators = filenameFromContentDisposition('attachment; filename="../../etc/passwd"');
    const withControls = filenameFromContentDisposition('attachment; filename="a\u0000\u001Fb.csv"');
    // Assert
    expect(withSeparators).toBe('.._.._etc_passwd');
    expect(withControls).toBe('ab.csv');
  });

  it('returns null when a quoted filename sanitises away rather than treating it as bare', () => {
    // Arrange: inputs are inline
    // Act
    const emptyQuoted = filenameFromContentDisposition('attachment; filename=""');
    const dotsQuoted = filenameFromContentDisposition('attachment; filename=".."');
    const noFilenameParam = filenameFromContentDisposition('attachment');
    // Assert
    expect(emptyQuoted).toBeNull();
    expect(dotsQuoted).toBeNull();
    expect(noFilenameParam).toBeNull();
  });
});

describe('fallbackExportFilename', () => {
  it('uses both date bounds, either bound, or all', () => {
    // Arrange: inputs are inline
    // Act
    const both = fallbackExportFilename('01-01-2026', '31-12-2026');
    const afterOnly = fallbackExportFilename('01-01-2026', '');
    const beforeOnly = fallbackExportFilename('', '31-12-2026');
    const neither = fallbackExportFilename();
    // Assert
    expect(both).toBe('withdrawals-01-01-2026_31-12-2026.csv');
    expect(afterOnly).toBe('withdrawals-01-01-2026_all.csv');
    expect(beforeOnly).toBe('withdrawals-all_31-12-2026.csv');
    expect(neither).toBe('withdrawals-all.csv');
  });

  it('sanitises date bounds taken straight from the url', () => {
    // Arrange: inputs are inline
    // This is the branch that actually runs cross-origin, so a hand-edited
    // `?after=` must not reach the anchor's download attribute unfiltered.
    // Act
    const withSeparators = fallbackExportFilename('../../etc/passwd', '');
    const withControls = fallbackExportFilename('a\u0000b', '');
    // Assert
    expect(withSeparators).toBe('withdrawals-.._.._etc_passwd_all.csv');
    expect(withControls).toBe('withdrawals-ab_all.csv');
  });
});

describe('requestWithdrawalExport', () => {
  it('sends the exact URL and authenticated CSV headers, then downloads the response blob with its header filename', async () => {
    // Arrange
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () =>
        new Response(new Blob(['id,status\nw-1,Pending\n']), {
          headers: { 'Content-Disposition': 'attachment; filename="ledger.csv"' },
        }),
    );
    const download = vi.fn();
    // Act
    const result = await requestWithdrawalExport({
      baseUrl: 'https://api.example.com/',
      filters: {
        Id: 'w-1',
        UserId: 'u-1',
        CompleterId: 'c-1',
        Min: '10',
        Max: '20',
        Status: 'Pending',
        Before: '31-12-2026',
        After: '01-01-2026',
      },
      accessToken: 'access-token',
      messages,
      fetch,
      download,
    });
    const text = await (download.mock.calls[0][0] as Blob).text();
    // Assert
    expect(result).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example.com/api/v1.0/Withdrawal/export?Id=w-1&UserId=u-1&CompleterId=c-1&Min=10&Max=20&Status=Pending&Before=31-12-2026&After=01-01-2026',
      {
        method: 'GET',
        headers: {
          Authorization: 'Bearer access-token',
          Accept: 'text/csv, application/problem+json, application/json',
        },
      },
    );
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0][1]).toBe('ledger.csv');
    expect(text).toBe('id,status\nw-1,Pending\n');
  });

  it('uses the date-based fallback when Content-Disposition is unavailable', async () => {
    // Arrange
    const download = vi.fn();
    // Act
    const result = await requestWithdrawalExport({
      baseUrl: 'https://api.example.com',
      filters: { After: '01-01-2026', Before: '31-12-2026' },
      accessToken: 'access-token',
      messages,
      fetch: async () => new Response(new Blob(['csv'])),
      download,
    });
    // Assert
    expect(result).toEqual({ ok: true });
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'withdrawals-01-01-2026_31-12-2026.csv');
  });

  it('asks for re-authentication on 401 instead of showing a dead toast', async () => {
    // Arrange
    // The client-side expiry check passed, so the token looked live; only the
    // server knows it was revoked/rotated or that the clocks disagree. A
    // message here would strand the admin on a button that never works.
    const download = vi.fn();
    // Act
    const result = await requestWithdrawalExport({
      baseUrl: 'https://api.example.com',
      filters: {},
      accessToken: 'stale-token',
      messages,
      fetch: async () => new Response(null, { status: 401 }),
      download,
    });
    // Assert
    expect(result).toEqual({ ok: false, reauth: true });
    expect(download).not.toHaveBeenCalled();
  });

  it('returns a readable failure without downloading an unsuccessful response', async () => {
    // Arrange
    const download = vi.fn();
    // Act
    const result = await requestWithdrawalExport({
      baseUrl: 'https://api.example.com',
      filters: {},
      accessToken: 'access-token',
      messages,
      fetch: async () => new Response(null, { status: 404 }),
      download,
    });
    // Assert
    expect(result).toEqual({ ok: false, message: 'unavailable copy' });
    expect(download).not.toHaveBeenCalled();
  });
});

describe('exportErrorMessage', () => {
  it('uses dedicated localized messages for 403 and 404', async () => {
    // Arrange: inputs are inline
    // Act
    const forbiddenMessage = exportErrorMessage(new Response(null, { status: 403 }), messages);
    const unavailableMessage = exportErrorMessage(new Response(null, { status: 404 }), messages);
    // Assert
    await expect(forbiddenMessage).resolves.toBe('forbidden copy');
    await expect(unavailableMessage).resolves.toBe('unavailable copy');
  });

  it('surfaces a ProblemDetails detail and otherwise uses generic localized copy', async () => {
    // Arrange: inputs are inline
    // Act
    const problemMessage = exportErrorMessage(
      new Response(JSON.stringify({ status: 500, title: 'Server error', type: 'about:blank', detail: 'Try later' })),
      messages,
    );
    const notJsonMessage = exportErrorMessage(new Response('not JSON', { status: 500 }), messages);
    // Assert
    await expect(problemMessage).resolves.toBe('Try later');
    await expect(notJsonMessage).resolves.toBe('failed copy');
  });

  it('falls back to generic copy for JSON that is not usable ProblemDetails', async () => {
    // Arrange: inputs are inline
    // Act
    // Well-formed JSON that is not a problem document at all.
    const notAProblem = exportErrorMessage(new Response(JSON.stringify({ oops: true }), { status: 500 }), messages);
    // A real problem document whose detail is empty carries no message worth
    // showing, so the localized generic wins.
    const emptyDetail = exportErrorMessage(
      new Response(JSON.stringify({ status: 500, title: 'Server error', type: 'about:blank', detail: '' })),
      messages,
    );
    // Assert
    await expect(notAProblem).resolves.toBe('failed copy');
    await expect(emptyDetail).resolves.toBe('failed copy');
  });
});

describe('triggerBlobDownload', () => {
  it('uses a synthetic anchor and revokes the object URL after a non-zero delay', () => {
    // Arrange
    const anchor = { href: '', download: '', rel: '', click: vi.fn(), remove: vi.fn() };
    const revokeObjectURL = vi.fn();
    const append = vi.fn();
    const defer = vi.fn();
    let deferred: (() => void) | undefined;
    defer.mockImplementation((callback: () => void) => {
      deferred = callback;
    });
    // Act
    triggerBlobDownload(new Blob(['csv']), 'ledger.csv', {
      createObjectURL: () => 'blob:withdrawals',
      revokeObjectURL,
      createAnchor: () => anchor,
      append,
      defer,
    });
    // Assert
    expect(anchor).toMatchObject({ href: 'blob:withdrawals', download: 'ledger.csv', rel: 'noopener' });
    expect(defer).toHaveBeenCalledWith(expect.any(Function), OBJECT_URL_REVOKE_DELAY_MS);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    // Act
    deferred?.();
    // Assert
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:withdrawals');
  });

  // The cleanup guarantees are the whole reason the browser calls are
  // injected: a leaked object URL pins the CSV in memory for the tab's
  // lifetime, and a stray anchor left in the body is a visible artefact.
  it('still removes the anchor when the click throws', () => {
    // Arrange
    const anchor = {
      href: '',
      download: '',
      rel: '',
      click: vi.fn(() => {
        throw new Error('blocked');
      }),
      remove: vi.fn(),
    };
    // Act
    const run = () =>
      triggerBlobDownload(new Blob(['csv']), 'ledger.csv', {
        createObjectURL: () => 'blob:withdrawals',
        revokeObjectURL: vi.fn(),
        createAnchor: () => anchor,
        append: vi.fn(),
        defer: vi.fn(),
      });
    // Assert
    expect(run).toThrow('blocked');
    expect(anchor.remove).toHaveBeenCalledOnce();
  });

  it('still schedules the object URL revoke when appending throws', () => {
    // Arrange
    const revokeObjectURL = vi.fn();
    let deferred: (() => void) | undefined;
    // Act
    const run = () =>
      triggerBlobDownload(new Blob(['csv']), 'ledger.csv', {
        createObjectURL: () => 'blob:withdrawals',
        revokeObjectURL,
        createAnchor: () => ({ href: '', download: '', rel: '', click: vi.fn(), remove: vi.fn() }),
        append: () => {
          throw new Error('detached');
        },
        defer: callback => {
          deferred = callback;
        },
      });
    // Assert
    expect(run).toThrow('detached');
    // Act
    deferred?.();
    // Assert
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:withdrawals');
  });
});
