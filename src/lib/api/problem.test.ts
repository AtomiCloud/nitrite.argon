import { describe, expect, it } from 'vitest';
import { callApi, isProblemDetails, problemMessage } from './problem';
import type { HttpResponse } from './core/http-client';

function response<T>(ok: boolean, data: T, error: unknown, status = ok ? 200 : 400): HttpResponse<T, unknown> {
  return { ok, data, error, status, statusText: ok ? 'OK' : 'Bad Request' } as unknown as HttpResponse<T, unknown>;
}

describe('callApi', () => {
  it('returns data on success', async () => {
    expect(await callApi(async () => response(true, { a: 1 }, null), 'x')).toEqual({ ok: true, data: { a: 1 } });
  });

  it('passes zinc problem details through when the client throws the response', async () => {
    const problem = { type: 'https://e/x', title: 'Bad', status: 400, detail: 'nope', traceId: 't' };
    const r = await callApi(async () => {
      throw response(false, null, problem);
    }, 'fallback');
    expect(r).toEqual({ ok: false, problem });
  });

  it('wraps a non-problem error body with the fallback message and status', async () => {
    const r = await callApi(async () => {
      throw response(false, null, 'plain text', 502);
    }, 'Could not load');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.problem.status).toBe(502);
      expect(r.problem.detail).toContain('Could not load');
    }
  });

  it('wraps network errors as a local problem', async () => {
    const r = await callApi(async () => {
      throw new TypeError('fetch failed');
    }, 'Could not load');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.problem.type).toBe('local');
      expect(problemMessage(r.problem)).toBe('Could not load (fetch failed)');
    }
  });
});

describe('isProblemDetails', () => {
  it('needs type, title and status', () => {
    expect(isProblemDetails({ type: 'a', title: 'b', status: 1 })).toBe(true);
    expect(isProblemDetails({ title: 'b', status: 1 })).toBe(false);
    expect(isProblemDetails(null)).toBe(false);
  });
});
