// zod/mini: this module runs in the browser too, and the mini build tree-shakes to the few checks used here
import { z } from 'zod/mini';
import type { HttpResponse } from '@/lib/api/core/http-client';
import { DECLARED_PROBLEMS } from './problem-ids';

/**
 * The API edge. Only this module knows what a wire Problem is (RFC 9457 body
 * from zinc, or from this app's own proxy). Everything past it speaks
 * `Failure`: a classified kind, the Problem id from the approved type URI,
 * a ready-to-show message, an opaque trace id and, for the few Problems whose
 * payload a screen acts on, a typed `detail`. Local failures (network, parse)
 * use the same shape. Backend `detail` strings stay English; local fallbacks
 * arrive already translated.
 */
const problemSchema = z.looseObject({
  type: z.string().check(z.minLength(1)),
  title: z.string(),
  detail: z.nullish(z.string()),
  status: z.int().check(z.gte(100), z.lte(599)),
  traceId: z.nullish(z.string()),
  data: z.optional(z.unknown()),
});

interface Problem {
  type: string;
  title: string;
  detail?: string | null;
  status: number;
  traceId?: string | null;
  data?: unknown;
  code?: unknown;
}

export type FailureKind =
  | 'unauthenticated'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'invalid'
  | 'unavailable'
  | 'server'
  | 'client'
  /** The body was a Problem but its type is not an approved portal URI: nothing is assumed about it. */
  | 'unknown';

/** Typed payloads. */
export type FailurePayload =
  | { type: 'refundablePool'; required: number; available: number }
  | { type: 'userWipeConflict'; reason: WipeConflictReason }
  /** `retryAt`: setup_limit only, ISO time (UTC) when a new card setup is allowed again. */
  | { type: 'cardRefusal'; refusal: string; code: string; retryAt?: string };

export type WipeConflictReason = 'wallet_not_empty' | 'withdrawal_in_flight' | 'already_wiped';

export interface Failure {
  kind: FailureKind;
  /** Problem id (last segment of the type URI), `local` for client failures, `unknown` when unclassifiable. */
  code: string;
  status: number;
  title: string;
  /** Ready-to-show line: zinc's detail (English), else its title; client failures carry the translated fallback. */
  message: string;
  /** Opaque support id; 'local' for client failures. */
  traceId?: string | null;
  /** zinc's own explanation, when it sent a non-empty one. */
  detail?: string;
  /**
   * The stable machine code zinc puts on a problem body next to its type (e.g. `idempotency_conflict` and
   * `already_booked` on `booking_submission_problem`). The type alone does not tell them apart.
   */
  reason?: string;
  /** Typed payload for the few Problems a screen acts on; narrowed here and nowhere else. */
  payload?: FailurePayload;
  /** How long to wait before trying again (a rate limit): zinc's typed `retryAfterSeconds` or its Retry-After header. */
  retryAfterSeconds?: number;
}

/** Seconds from a typed field or a Retry-After header value; only a sane positive wait counts (capped at one hour). */
export function toRetryAfter(value: unknown): number | undefined {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d{1,6}$/.test(value.trim())
        ? Number(value)
        : NaN;
  return Number.isFinite(n) && n > 0 ? Math.min(3600, Math.ceil(n)) : undefined;
}

/**
 * Approved Problem identity: `{portal}/docs/{landscape}/{platform}/{service}/{module}/{version}/{id}`.
 * Classification reads the path segments, never the host.
 */
export interface ProblemIdentity {
  landscape: string;
  platform: string;
  service: string;
  module: string;
  version: string;
  id: string;
}

/** One path segment of an approved identity: lowercase letters, digits, dash, underscore. */
const SEGMENT = '[a-z][a-z0-9_-]*';

/**
 * The approved identity, matched against the RAW string before any URL
 * canonicalisation. `new URL` silently rewrites dot segments, `..`, backslashes,
 * tabs/newlines and percent-escapes, which would let a noncanonical type claim a
 * declared identity; so the original text must already be exactly
 * `http(s)://authority/docs/{landscape}/{platform}/{service}/{module}/{version}/{id}`
 * with no userinfo, query, fragment, whitespace, control characters or backslash.
 * The authority is not matched by a hand-written host grammar (that rejected
 * bracketed IPv6 such as [::1]:3000); the URL constructor validates it instead,
 * and the identity always comes from the literal path fields.
 */
const AUTHORITY = String.raw`[^/\\?#@\s\x00-\x1f]+`;
const RAW_TYPE = new RegExp(
  `^https?://${AUTHORITY}/docs/(${SEGMENT})/(${SEGMENT})/(${SEGMENT})/(${SEGMENT})/(${SEGMENT})/(${SEGMENT})$`,
);

export function parseProblemType(type: string): ProblemIdentity | null {
  const m = RAW_TYPE.exec(type);
  if (!m) return null;
  // The literal path is already the identity; the constructor validates the authority
  // (scheme, host, port, IPv6 brackets) and must agree on the path.
  let url: URL;
  try {
    url = new URL(type);
  } catch {
    return null;
  }
  if (url.host === '' || url.username !== '' || url.password !== '') return null;
  const [, landscape, platform, service, module, version, id] = m;
  return { landscape, platform, service, module, version, id };
}

/**
 * A Problem is known only when its exact module (platform/service/module/version)
 * AND its id are declared in problem-ids.ts. Anything else (another platform,
 * service, module or version, an undeclared id, or a malformed identity) stays
 * in the explicit unknown path: it is shown, never classified or narrowed.
 */
export function isKnownProblem(identity: ProblemIdentity): boolean {
  const declared = DECLARED_PROBLEMS[`${identity.platform}/${identity.service}/${identity.module}/${identity.version}`];
  return declared !== undefined && declared.includes(identity.id);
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

const poolSchema = z.object({ required: z.number(), available: z.number() });
const wipeSchema = z.object({ reason: z.enum(['wallet_not_empty', 'withdrawal_in_flight', 'already_wiped']) });
/** zinc's card_problem data: the refusal kind and its stable machine code (and, for setup_limit, when to retry). */
const cardSchema = z.object({ kind: z.string(), code: z.string(), retryAfter: z.nullish(z.string()) });

function narrow(identity: ProblemIdentity, data: unknown): FailurePayload | undefined {
  // Typed payloads exist only for zinc's api/v1 Problems.
  if (identity.service !== 'zinc') return undefined;
  const id = identity.id;
  if (id === 'insufficient_refundable_pool') {
    const p = poolSchema.safeParse(data);
    return p.success ? { type: 'refundablePool', ...p.data } : undefined;
  }
  if (id === 'invalid_user_wipe_operation') {
    const w = wipeSchema.safeParse(data);
    return w.success ? { type: 'userWipeConflict', reason: w.data.reason } : undefined;
  }
  if (id === 'card_problem') {
    const c = cardSchema.safeParse(data);
    return c.success
      ? {
          type: 'cardRefusal',
          refusal: c.data.kind,
          code: c.data.code,
          ...(c.data.retryAfter ? { retryAt: c.data.retryAfter } : {}),
        }
      : undefined;
  }
  return undefined;
}

/**
 * The stable machine code of a problem. zinc serialises its domain problem into the body's `data` (so a
 * booking_submission_problem is `{ ..., data: { detail, code, lines } }`); a code at the top level of the body is read too.
 * Only booking_submission_problem is read from `data`: other problems keep their own meaning of `data.code`.
 */
function reasonOf(p: Problem, id: string | undefined): string | undefined {
  const top = typeof p.code === 'string' && p.code !== '' ? p.code : undefined;
  if (top !== undefined || id !== 'booking_submission_problem') return top;
  const inData = (p.data as { code?: unknown } | null | undefined)?.code;
  return typeof inData === 'string' && inData !== '' ? inData : undefined;
}

function toFailure(p: Problem): Failure {
  const parsed = parseProblemType(p.type);
  const identity = parsed !== null && isKnownProblem(parsed) ? parsed : null;
  return {
    kind: identity ? classifyStatus(p.status) : 'unknown',
    code: identity?.id ?? 'unknown',
    status: p.status,
    title: p.title,
    message: p.detail || p.title || p.type,
    traceId: p.traceId,
    detail: p.detail ? p.detail : undefined,
    reason: reasonOf(p, identity?.id),
    payload: identity ? narrow(identity, p.data) : undefined,
    retryAfterSeconds: toRetryAfter((p.data as { retryAfterSeconds?: unknown } | null | undefined)?.retryAfterSeconds),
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

/** Plain, serializable result: safe to pass from a server component to a client one. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: Failure };

/**
 * Validate an untrusted body at the HTTP boundary (every field's type, not just
 * its presence) and classify it. Null when the body is not a Problem at all.
 */
export function parseFailure(body: unknown): Failure | null {
  const parsed = problemSchema.safeParse(body);
  return parsed.success ? toFailure(parsed.data as Problem) : null;
}

function isHttpResponse(value: unknown): value is HttpResponse<unknown, unknown> {
  return typeof value === 'object' && value !== null && 'ok' in value && 'error' in value && 'data' in value;
}

function fromResponse(r: HttpResponse<unknown, unknown>, fallback: string): Failure {
  const failure =
    parseFailure(r.error) ?? localProblem(fallback, typeof r.error === 'string' ? r.error : r.statusText, r.status);
  // the Retry-After header is the fallback when the typed body field is absent
  const header = toRetryAfter(r.headers?.get?.('retry-after'));
  return failure.retryAfterSeconds === undefined && header !== undefined
    ? { ...failure, retryAfterSeconds: header }
    : failure;
}

/** Fold anything a generated-client call can throw (the Response, a network error) into a Failure. */
export function failureFromThrown(e: unknown, fallback: string): Failure {
  return isHttpResponse(e) ? fromResponse(e, fallback) : localProblem(fallback, e);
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
    return { ok: false, problem: fromResponse(r as HttpResponse<unknown, unknown>, fallback) };
  } catch (e) {
    return { ok: false, problem: failureFromThrown(e, fallback) };
  }
}

/** The user-facing line for a failure. */
export function problemMessage(p: Pick<Failure, 'message'>): string {
  return p.message;
}
