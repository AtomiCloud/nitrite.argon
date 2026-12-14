import { z } from 'zod';
import type { HttpResponse } from '@/lib/api/core/http-client';

/**
 * RFC 7807 problem details, as zinc returns them. Local failures (network,
 * parse) are wrapped into the same shape so every caller handles ONE type.
 * Backend `detail` strings stay English (argon behaviour); local fallbacks
 * are passed in already translated.
 */
const problemDetailsSchema = z.looseObject({
  /** zinc sends an absolute problem type URI; this app's own proxy sends short codes (csrf, not_found); `local` is client-side. Must be non-empty text. */
  type: z.string().min(1),
  title: z.string(),
  detail: z.string().nullish(),
  status: z.number().int().min(100).max(599),
  traceId: z.string().nullish(),
  data: z.unknown().optional(),
});

export interface ProblemDetails {
  type: string;
  title: string;
  detail?: string | null;
  status: number;
  traceId?: string | null;
  data?: unknown;
}

/** What a feature may know about a failed call. The wire Problem never leaves this adapter. */
export type FailureKind =
  'unauthenticated' | 'forbidden' | 'notFound' | 'conflict' | 'invalid' | 'unavailable' | 'server' | 'client';

export interface Failure {
  kind: FailureKind;
  /** Problem type code from zinc (or this app's proxy), for narrow feature-level matching; 'local' for client failures. */
  code: string;
  status: number;
  title: string;
  /** Ready-to-show line: zinc's detail (English), else its title; client failures carry the translated fallback. */
  message: string;
  /** Opaque support id; 'local' for client failures. */
  traceId?: string | null;
  /** Opaque extension payload; only narrow it with a feature-owned guard (e.g. wipeConflictReason). */
  data?: unknown;
}

export function classifyStatus(status: number, local = false): FailureKind {
  if (local && status === 0) return 'client';
  if (status === 401) return 'unauthenticated';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'invalid';
  if (status === 502 || status === 503 || status === 504) return 'unavailable';
  if (status >= 500) return 'server';
  return 'client';
}

/** Plain, serializable result: safe to pass from a server component to a client one. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: Failure };

/** Validate an untrusted body at the HTTP boundary: every field's type, not just its presence. */
export function parseProblemDetails(value: unknown): ProblemDetails | null {
  const parsed = problemDetailsSchema.safeParse(value);
  return parsed.success ? (parsed.data as ProblemDetails) : null;
}

export function isProblemDetails(value: unknown): value is ProblemDetails {
  return parseProblemDetails(value) !== null;
}

function isHttpResponse(value: unknown): value is HttpResponse<unknown, unknown> {
  return typeof value === 'object' && value !== null && 'ok' in value && 'error' in value && 'data' in value;
}

function toFailure(p: ProblemDetails): Failure {
  return {
    kind: classifyStatus(p.status),
    code: p.type,
    status: p.status,
    title: p.title,
    message: p.detail || p.title || p.type,
    traceId: p.traceId,
    data: p.data,
  };
}

export function localProblem(detail: string, error?: unknown, status = 0): Failure {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : undefined;
  return {
    kind: classifyStatus(status, true),
    code: 'local',
    status,
    title: 'Client Error',
    message: message ? `${detail} (${message})` : detail,
    traceId: 'local',
  };
}

async function fromResponse(r: HttpResponse<unknown, unknown>, fallback: string): Promise<Failure> {
  const problem = parseProblemDetails(r.error);
  if (problem) return toFailure(problem);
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

/** The user-facing line for a failure. */
export function problemMessage(p: Pick<Failure, 'message'>): string {
  return p.message;
}
