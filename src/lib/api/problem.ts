import type { HttpResponse } from '@/lib/api/core/http-client';

/**
 * RFC 7807 problem details, as zinc returns them. Local failures (network,
 * parse) are wrapped into the same shape so every caller handles ONE type.
 * Backend `detail` strings stay English (argon behaviour); local fallbacks
 * are passed in already translated.
 */
export interface ProblemDetails {
  type: string;
  title: string;
  detail?: string | null;
  status: number;
  traceId?: string | null;
  data?: unknown;
}

/** Plain, serializable result: safe to pass from a server component to a client one. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: ProblemDetails };

export function isProblemDetails(value: unknown): value is ProblemDetails {
  return typeof value === 'object' && value !== null && 'status' in value && 'title' in value && 'type' in value;
}

function isHttpResponse(value: unknown): value is HttpResponse<unknown, unknown> {
  return typeof value === 'object' && value !== null && 'ok' in value && 'error' in value && 'data' in value;
}

export function localProblem(detail: string, error?: unknown, status = 0): ProblemDetails {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : undefined;
  return {
    type: 'local',
    title: 'Client Error',
    detail: message ? `${detail} (${message})` : detail,
    status,
    traceId: 'local',
  };
}

async function fromResponse(r: HttpResponse<unknown, unknown>, fallback: string): Promise<ProblemDetails> {
  if (isProblemDetails(r.error)) return r.error;
  return localProblem(fallback, typeof r.error === 'string' ? r.error : r.statusText, r.status);
}

/**
 * Run one generated-client call and fold every failure mode into ApiResult.
 * The generated client throws the Response on non-2xx; network errors throw
 * plain errors. `fallback` is the (translated) message for local failures.
 */
export async function callApi<T>(f: () => Promise<HttpResponse<T, unknown>>, fallback: string): Promise<ApiResult<T>> {
  try {
    const r = await f();
    if (r.ok) return { ok: true, data: r.data };
    return { ok: false, problem: await fromResponse(r as HttpResponse<unknown, unknown>, fallback) };
  } catch (e) {
    if (isHttpResponse(e)) return { ok: false, problem: await fromResponse(e, fallback) };
    return { ok: false, problem: localProblem(fallback, e) };
  }
}

/** The user-facing line for a problem: zinc's detail, else its title. */
export function problemMessage(p: ProblemDetails): string {
  return p.detail || p.title || p.type;
}
