import { describe, expect, it } from 'vitest';
import { callApi, classifyStatus, isProblemDetails, parseProblemDetails, problemMessage } from './problem';
import type { HttpResponse } from './core/http-client';

function response<T>(ok: boolean, data: T, error: unknown, status = ok ? 200 : 400): HttpResponse<T, unknown> {
  return { ok, data, error, status, statusText: ok ? 'OK' : 'Bad Request' } as unknown as HttpResponse<T, unknown>;
}

const valid = { type: 'https://e.example/x', title: 'Bad', status: 400, detail: 'nope', traceId: 't' };

describe('callApi', () => {
  it('returns data on success', async () => {
    // Arrange
    const call = async () => response(true, { a: 1 }, null);
    // Act
    const r = await callApi(call, 'x');
    // Assert
    expect(r).toEqual({ ok: true, data: { a: 1 } });
  });

  it('passes zinc problem details through when the client throws the response', async () => {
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
        code: valid.type,
        status: 400,
        title: 'Bad',
        message: 'nope',
        traceId: 't',
        data: undefined,
      },
    });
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

  it('wraps network errors as a local problem', async () => {
    // Arrange
    const call = async () => {
      throw new TypeError('fetch failed');
    };
    // Act
    const r = await callApi(call, 'Could not load');
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.problem.code).toBe('local');
      expect(problemMessage(r.problem)).toBe('Could not load (fetch failed)');
    }
  });
});

describe('parseProblemDetails', () => {
  it('accepts a full problem and keeps unknown extension members', () => {
    // Arrange
    const body = { ...valid, extra: 1 };
    // Act
    const p = parseProblemDetails(body);
    // Assert
    expect(p).toMatchObject(valid);
    expect(p).toHaveProperty('extra', 1);
  });

  it('accepts null detail and trace id', () => {
    // Arrange
    const body = { ...valid, detail: null, traceId: null };
    // Act
    const p = parseProblemDetails(body);
    // Assert
    expect(p).not.toBeNull();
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
    const p = parseProblemDetails(body);
    // Assert
    expect(p).toBeNull();
  });
});

describe('isProblemDetails', () => {
  it('needs a valid type, title and status', () => {
    // Arrange
    const ok = valid;
    const bad = { title: 'b', status: 1 };
    // Act
    const results = [isProblemDetails(ok), isProblemDetails(bad), isProblemDetails(null)];
    // Assert
    expect(results).toEqual([true, false, false]);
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

  it('marks status-0 local failures as client', () => {
    // Arrange
    const call = async () => {
      throw new TypeError('fetch failed');
    };
    // Act
    const run = callApi(call, 'x');
    // Assert
    return expect(run).resolves.toMatchObject({ ok: false, problem: { kind: 'client', code: 'local' } });
  });
});
