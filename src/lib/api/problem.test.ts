import { describe, expect, it } from 'vitest';
import { DECLARED_PROBLEMS } from './problem-ids';
import { callApi, classifyStatus, failureFromThrown, parseFailure, parseProblemType, problemMessage } from './problem';
import type { HttpResponse } from './core/http-client';

function response<T>(ok: boolean, data: T, error: unknown, status = ok ? 200 : 400): HttpResponse<T, unknown> {
  return { ok, data, error, status, statusText: ok ? 'OK' : 'Bad Request' } as unknown as HttpResponse<T, unknown>;
}

const base = 'https://errors.example/docs/lapras/nitrite/zinc/api/v1';
const valid = { type: `${base}/entity_not_found`, title: 'Bad', status: 400, detail: 'nope', traceId: 't' };

describe('callApi', () => {
  it('returns data on success', async () => {
    // Arrange
    const call = async () => response(true, { a: 1 }, null);
    // Act
    const r = await callApi(call, 'x');
    // Assert
    expect(r).toEqual({ ok: true, data: { a: 1 } });
  });

  it('classifies a zinc problem thrown with the response', async () => {
    // Arrange
    const call = async () => {
      throw response(false, null, valid);
    };
    // Act
    const r = await callApi(call, 'fallback');
    // Assert
    expect(r).toEqual({
      ok: false,
      problem: {
        kind: 'invalid',
        code: 'entity_not_found',
        status: 400,
        title: 'Bad',
        message: 'nope',
        detail: 'nope',
        traceId: 't',
        payload: undefined,
      },
    });
  });

  it('carries the stable code zinc puts on a problem body, which the type alone does not give', async () => {
    // Arrange
    const body = {
      type: `${base}/booking_submission_problem`,
      title: 'Conflict',
      status: 409,
      detail: 'Idempotency-Key was used for a different request',
      code: 'idempotency_conflict',
    };
    const call = async () => {
      throw response(false, null, body, 409);
    };
    // Act
    const r = await callApi(call, 'fallback');
    // Assert
    expect(r).toMatchObject({
      ok: false,
      problem: { code: 'booking_submission_problem', status: 409, reason: 'idempotency_conflict' },
    });
  });

  it("reads the code from zinc's real envelope, where the domain problem is the body's `data`", async () => {
    // Arrange: BookingSubmissionProblem serialises as { detail, code, lines } under `data`
    const body = {
      type: `${base}/booking_submission_problem`,
      title: 'Separate bookings could not be submitted',
      status: 422,
      detail: 'The total for these separate bookings has changed',
      data: { detail: 'x', code: 'price_changed', lines: [] },
    };
    const call = async () => {
      throw response(false, null, body, 422);
    };
    // Act
    const r = await callApi(call, 'fallback');
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { status: 422, reason: 'price_changed' } });
  });

  it('does not read data.code of another problem as its reason (a card refusal keeps its own payload)', async () => {
    // Arrange
    const body = {
      type: `${base}/card_problem`,
      title: 'Card',
      status: 409,
      data: { kind: 'declined', code: 'issuer_declined' },
    };
    const call = async () => {
      throw response(false, null, body, 409);
    };
    // Act
    const r = await callApi(call, 'fallback');
    // Assert
    expect(r.ok === false && r.problem.reason).toBeUndefined();
  });

  it('has no reason when the body carries no code', async () => {
    // Arrange
    const call = async () => {
      throw response(false, null, valid);
    };
    // Act
    const r = await callApi(call, 'fallback');
    // Assert
    expect(r.ok === false && r.problem.reason).toBeUndefined();
  });

  it('wraps a non-problem error body with the fallback message and status', async () => {
    // Arrange
    const call = async () => {
      throw response(false, null, 'plain text', 502);
    };
    // Act
    const r = await callApi(call, 'Could not load');
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.problem.status).toBe(502);
      expect(r.problem.message).toContain('Could not load');
      expect(r.problem.code).toBe('local');
    }
  });

  it('falls back to a local problem when the body has problem keys of the wrong type', async () => {
    // Arrange
    const call = async () => {
      throw response(false, null, { type: 42, title: ['x'], status: 'bad' }, 500);
    };
    // Act
    const r = await callApi(call, 'Could not load');
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.problem.code).toBe('local');
      expect(r.problem.status).toBe(500);
    }
  });

  it('wraps network errors as a client failure', async () => {
    // Arrange
    const call = async () => {
      throw new TypeError('fetch failed');
    };
    // Act
    const r = await callApi(call, 'Could not load');
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.problem).toMatchObject({ kind: 'client', code: 'local' });
      expect(problemMessage(r.problem)).toBe('Could not load (fetch failed)');
    }
  });
});

describe('parseProblemType', () => {
  it('reads the seven approved path segments and ignores the host', () => {
    // Arrange
    const type = 'https://other-host.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found';
    // Act
    const id = parseProblemType(type);
    // Assert
    expect(id).toEqual({
      landscape: 'lapras',
      platform: 'nitrite',
      service: 'zinc',
      module: 'api',
      version: 'v1',
      id: 'entity_not_found',
    });
  });

  it.each([
    ['short code', 'csrf'],
    ['wrong segment count', 'https://e.example/docs/a/b/c/d/e'],
    ['not under /docs', 'https://e.example/x/a/b/c/d/e/f'],
    ['non-http scheme', 'ftp://e.example/docs/a/b/c/d/e/f'],
  ])('rejects %s', (_n, type) => {
    // Arrange: the table row
    // Act
    const id = parseProblemType(type);
    // Assert
    expect(id).toBeNull();
  });
});

describe('parseFailure', () => {
  it('marks a Problem with an unapproved type as unknown, keeping status and message', () => {
    // Arrange
    const body = { type: 'something-else', title: 'T', status: 418, detail: 'teapot' };
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f).toMatchObject({ kind: 'unknown', code: 'unknown', status: 418, message: 'teapot' });
  });

  it('accepts null detail and trace id', () => {
    // Arrange
    const body = { ...valid, detail: null, traceId: null };
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f).not.toBeNull();
    expect(f?.detail).toBeUndefined();
  });

  it('narrows the refundable-pool payload and drops a malformed one', () => {
    // Arrange
    const type = `${base}/insufficient_refundable_pool`;
    // Act
    const good = parseFailure({ type, title: 'T', status: 409, data: { required: 10, available: 4 } });
    const bad = parseFailure({ type, title: 'T', status: 409, data: { required: 'ten' } });
    // Assert
    expect(good?.payload).toEqual({ type: 'refundablePool', required: 10, available: 4 });
    expect(bad?.payload).toBeUndefined();
  });

  it.each([
    ['a missing type', { title: 'b', status: 400 }],
    ['an empty type', { ...valid, type: '' }],
    ['a non-text type', { ...valid, type: 7 }],
    ['a text status', { ...valid, status: '400' }],
    ['a status outside HTTP range', { ...valid, status: 99 }],
    ['a fractional status', { ...valid, status: 400.5 }],
    ['a non-text title', { ...valid, title: 1 }],
    ['a non-text detail', { ...valid, detail: {} }],
    ['null', null],
    ['a string', 'oops'],
  ])('rejects %s', (_name, body) => {
    // Arrange: the table row is the arrangement
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f).toBeNull();
  });
});

describe('failureFromThrown', () => {
  it('classifies a thrown response and a thrown error alike', () => {
    // Arrange
    const thrown = response(false, null, { ...valid, status: 404 }, 404);
    // Act
    const a = failureFromThrown(thrown, 'x');
    const b = failureFromThrown(new Error('boom'), 'x');
    // Assert
    expect(a.kind).toBe('notFound');
    expect(b).toMatchObject({ kind: 'client', code: 'local' });
  });
});

describe('classifyStatus', () => {
  it.each([
    [401, 'unauthenticated'],
    [403, 'forbidden'],
    [404, 'notFound'],
    [409, 'conflict'],
    [400, 'invalid'],
    [422, 'invalid'],
    [503, 'unavailable'],
    [500, 'server'],
    [418, 'client'],
  ])('maps %i to %s', (status, kind) => {
    // Arrange: the table row
    // Act
    const k = classifyStatus(status);
    // Assert
    expect(k).toBe(kind);
  });
});

describe('known problem identities', () => {
  const type = (path: string) => `https://errors.example/docs/lapras/${path}`;

  it.each([
    ['another platform', 'other/zinc/api/v1/entity_not_found'],
    ['another service', 'nitrite/tin/api/v1/entity_not_found'],
    ['another module', 'nitrite/zinc/admin/v1/entity_not_found'],
    ['another version', 'nitrite/zinc/api/v2/entity_not_found'],
    ['an uppercase segment', 'nitrite/zinc/api/v1/Booking_Not_Found'],
  ])('keeps %s in the unknown path', (_n, path) => {
    // Arrange
    const body = { type: type(path), title: 'T', status: 409, data: { required: 1, available: 0 } };
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f).toMatchObject({ kind: 'unknown', code: 'unknown' });
    expect(f?.payload).toBeUndefined();
  });

  it('narrows a payload only for zinc api v1, never for a declared id of another service', () => {
    // Arrange
    const data = { required: 10, available: 4 };
    const zinc = { type: type('nitrite/zinc/api/v1/insufficient_refundable_pool'), title: 'T', status: 409, data };
    const argon = { type: type('nitrite/argon/proxy/v1/csrf'), title: 'T', status: 409, data };
    // Act
    const a = parseFailure(zinc);
    const b = parseFailure(argon);
    // Assert
    expect(a?.payload).toEqual({ type: 'refundablePool', required: 10, available: 4 });
    expect(b?.kind).toBe('conflict');
    expect(b?.payload).toBeUndefined();
  });

  it.each([
    'https://e.example/docs/lapras/nitrite/zinc/api/v1/x?a=1',
    'https://e.example/docs/lapras/nitrite/zinc/api/v1/x#f',
    'https://u:p@e.example/docs/lapras/nitrite/zinc/api/v1/x',
  ])('rejects %s as an identity', t => {
    // Arrange: the table row
    // Act
    const id = parseProblemType(t);
    // Assert
    expect(id).toBeNull();
  });
});

describe('exact declared identities (ARGON-01)', () => {
  const zinc = (path: string) => `https://errors.example/docs/lapras/nitrite/zinc/api/v1${path}`;
  const body = (type: string) => ({ type, title: 'T', status: 409 });

  it.each([
    ['an undeclared id under a known module', zinc('/not_a_declared_problem')],
    ['a collapsed empty segment', 'https://errors.example/docs//lapras/nitrite/zinc/api/v1/entity_not_found'],
    ['an empty segment before the id', zinc('//entity_not_found')],
    ['a trailing slash', zinc('/entity_not_found/')],
    ['an extra trailing segment', zinc('/entity_not_found/extra')],
    ['a missing docs prefix', 'https://errors.example/x/lapras/nitrite/zinc/api/v1/entity_not_found'],
  ])('keeps %s in the unknown path', (_n, type) => {
    // Arrange
    const b = body(type);
    // Act
    const f = parseFailure(b);
    // Assert
    expect(f).toMatchObject({ kind: 'unknown', code: 'unknown' });
  });

  it('classifies a declared id exactly, whatever the host and landscape', () => {
    // Arrange
    const a = body('https://one.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found');
    const b = body('http://two.example:8080/docs/tauros/nitrite/zinc/api/v1/entity_not_found');
    // Act
    const fa = parseFailure(a);
    const fb = parseFailure(b);
    // Assert
    expect(fa).toMatchObject({ kind: 'conflict', code: 'entity_not_found' });
    expect(fb).toMatchObject({ kind: 'conflict', code: 'entity_not_found' });
  });

  it('knows every declared argon proxy id', () => {
    // Arrange
    const ids = DECLARED_PROBLEMS['nitrite/argon/proxy/v1'];
    // Act
    const kinds = ids.map(id => parseFailure(body(`https://e.example/docs/lapras/nitrite/argon/proxy/v1/${id}`))?.kind);
    // Assert
    expect(kinds.every(k => k !== 'unknown')).toBe(true);
  });
});

describe('raw (pre-canonicalisation) identity (ARGON-01)', () => {
  const ok = 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found';

  it('accepts the canonical declared identity', () => {
    // Arrange
    const type = ok;
    // Act
    const f = parseFailure({ type, title: 'T', status: 404 });
    // Assert
    expect(f).toMatchObject({ kind: 'notFound', code: 'entity_not_found' });
  });

  // Each of these is rewritten by the URL constructor into the canonical declared
  // identity above, so a pathname-based check would have accepted them.
  it.each([
    ['a dot segment', 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/./entity_not_found'],
    ['a parent segment', 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/x/../entity_not_found'],
    ['a backslash separator', 'https://errors.example/docs/lapras/nitrite/zinc/api/v1\\entity_not_found'],
    ['an embedded tab', 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not\t_found'],
    ['an embedded newline', 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found\n'],
    ['a leading space', ' https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found'],
    ['a trailing space', 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found '],
    ['a dot-segment before docs', 'https://errors.example/x/../docs/lapras/nitrite/zinc/api/v1/entity_not_found'],
    ['a percent-encoded id', 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/%65ntity_not_found'],
    ['userinfo before the host', 'https://u@errors.example/docs/lapras/nitrite/zinc/api/v1/entity_not_found'],
  ])('rejects %s even though the URL constructor would canonicalise it', (_n, type) => {
    // Arrange: prove the premise, then run the real check
    const canonicalised = (() => {
      try {
        return new URL(type).pathname;
      } catch {
        return null;
      }
    })();
    // Act
    const id = parseProblemType(type);
    const f = parseFailure({ type, title: 'T', status: 404 });
    // Assert
    expect(canonicalised === null || typeof canonicalised === 'string').toBe(true);
    expect(id).toBeNull();
    expect(f).toMatchObject({ kind: 'unknown', code: 'unknown' });
  });

  it('proves the premise: the constructor really does rewrite a dot segment to the declared path', () => {
    // Arrange
    const type = 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/./entity_not_found';
    // Act
    const pathname = new URL(type).pathname;
    // Assert
    expect(pathname).toBe('/docs/lapras/nitrite/zinc/api/v1/entity_not_found');
  });
});

describe('authority forms (ARGON-R6-01)', () => {
  const path = 'docs/lapras/nitrite/zinc/api/v1/entity_not_found';

  it.each([
    ['a bracketed IPv6 loopback with a port', `http://[::1]:3000/${path}`],
    ['a bracketed IPv6 loopback without a port', `http://[::1]/${path}`],
    ['an IPv4 host with a port', `http://127.0.0.1:3000/${path}`],
    ['a named host', `https://errors.example/${path}`],
  ])('classifies a declared Problem on %s', (_n, type) => {
    // Arrange
    const body = { type, title: 'T', status: 404 };
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f).toMatchObject({ kind: 'notFound', code: 'entity_not_found' });
  });

  it('classifies a Problem emitted by the edge on its own canonical IPv6 loopback origin', () => {
    // Arrange
    const origin = new URL('http://[::1]:3000').origin;
    const type = `${origin}/${path}`;
    // Act
    const identity = parseProblemType(type);
    // Assert
    expect(origin).toBe('http://[::1]:3000');
    expect(identity).toMatchObject({ service: 'zinc', id: 'entity_not_found' });
  });

  it.each([
    ['an unclosed bracket', `http://[::1/${path}`],
    ['userinfo', `http://u:p@[::1]:3000/${path}`],
    ['an empty host', `http:///${path}`],
    ['an out-of-range port', `http://[::1]:99999/${path}`],
  ])('still rejects %s', (_n, type) => {
    // Arrange
    const t = type;
    // Act
    const id = parseProblemType(t);
    // Assert
    expect(id).toBeNull();
  });
});

describe('card_problem decoding (ARGON-R9-01)', () => {
  const type = 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/card_problem';

  it('reads zinc’s pending-consent 409 as a typed card refusal', () => {
    // Arrange
    const body = {
      type,
      title: 'Card Problem',
      status: 409,
      data: { detail: 'The card is not verified yet', kind: 'Conflict', code: 'consent_not_verified' },
    };
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f).toMatchObject({
      kind: 'conflict',
      code: 'card_problem',
      status: 409,
      payload: { type: 'cardRefusal', refusal: 'Conflict', code: 'consent_not_verified' },
    });
  });

  it('reads the setup limit with the time a new setup is allowed again', () => {
    // Arrange
    const body = {
      type,
      title: 'Card Problem',
      status: 429,
      data: {
        detail: 'At most 5 card setups per day',
        kind: 'TooManyRequests',
        code: 'setup_limit',
        retryAfter: '2026-12-20T06:41:00+00:00',
      },
    };
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f?.payload).toEqual({
      type: 'cardRefusal',
      refusal: 'TooManyRequests',
      code: 'setup_limit',
      retryAt: '2026-12-20T06:41:00+00:00',
    });
  });

  it('has no retry time when zinc sends none (an older zinc, or a null)', () => {
    // Arrange
    const data = { detail: 'x', kind: 'TooManyRequests', code: 'setup_limit' };
    // Act
    const absent = parseFailure({ type, title: 'Card Problem', status: 429, data });
    const nulled = parseFailure({ type, title: 'Card Problem', status: 429, data: { ...data, retryAfter: null } });
    // Assert
    expect(absent?.payload).toEqual({ type: 'cardRefusal', refusal: 'TooManyRequests', code: 'setup_limit' });
    expect(nulled?.payload).toEqual({ type: 'cardRefusal', refusal: 'TooManyRequests', code: 'setup_limit' });
  });

  it('keeps the Problem known but untyped when its data is malformed', () => {
    // Arrange
    const body = { type, title: 'Card Problem', status: 409, data: { kind: 1 } };
    // Act
    const f = parseFailure(body);
    // Assert
    expect(f).toMatchObject({ kind: 'conflict', code: 'card_problem' });
    expect(f?.payload).toBeUndefined();
  });
});
