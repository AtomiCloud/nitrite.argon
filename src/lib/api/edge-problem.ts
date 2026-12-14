import 'server-only';
import { z } from 'zod';

/**
 * Problems this app originates itself (the /api/zinc proxy, keepalive). They
 * follow the same contract as zinc's: an `application/problem+json` body whose
 * `type` is `{errorPortal.url}/docs/{landscape}/{platform}/{service}/{module}/{version}/{id}`.
 * The portal origin and landscape are required settings; there is no default
 * host, because a wrong address is worse than failing.
 */
export const PROBLEM_PLATFORM = 'nitrite';
export const PROBLEM_SERVICE = 'argon';
export const PROBLEM_MODULE = 'proxy';
export const PROBLEM_VERSION = 'v1';

/** Every Problem argon itself can emit. Add an entry here before using a new id. */
export const EDGE_PROBLEMS = {
  csrf: { title: 'Forbidden', status: 403 },
  not_found: { title: 'Not Found', status: 404 },
  upstream_unreachable: { title: 'Service unavailable', status: 502 },
  session_expired: { title: 'Unauthorized', status: 401 },
  invalid_request: { title: 'Bad Request', status: 400 },
  upstream_refused: { title: 'Bad Gateway', status: 502 },
} as const;

export type EdgeProblemId = keyof typeof EDGE_PROBLEMS;

/** Landscapes that run on a developer machine; only these may use a plain-http portal. */
export const LOCAL_LANDSCAPES: readonly string[] = ['lapras'];

const portalSchema = z
  .object({
    ERROR_PORTAL_URL: z.string().min(1),
    LANDSCAPE: z
      .string()
      .min(1)
      .regex(/^[a-z0-9-]+$/, 'LANDSCAPE must be lowercase letters, digits or dashes'),
  })
  .superRefine((env, ctx) => {
    const bad = (message: string) => ctx.addIssue({ code: 'custom', path: ['ERROR_PORTAL_URL'], message });
    let url: URL;
    try {
      url = new URL(env.ERROR_PORTAL_URL);
    } catch {
      return bad('ERROR_PORTAL_URL must be an absolute URL');
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return bad('ERROR_PORTAL_URL must be http(s)');
    if (url.protocol === 'http:' && !LOCAL_LANDSCAPES.includes(env.LANDSCAPE)) {
      return bad('ERROR_PORTAL_URL must be https outside a local landscape');
    }
    if (url.username !== '' || url.password !== '') return bad('ERROR_PORTAL_URL must not carry credentials');
    if (url.search !== '' || url.hash !== '' || (url.pathname !== '/' && url.pathname !== '')) {
      return bad('ERROR_PORTAL_URL must be an origin: scheme + host (+ port), no path, query or fragment');
    }
    // Canonical origin only: lowercase host, no default port, optional single trailing slash.
    if (env.ERROR_PORTAL_URL.replace(/\/$/, '') !== url.origin) {
      return bad('ERROR_PORTAL_URL must be the canonical origin (lowercase host, no default port)');
    }
  });

export interface PortalSettings {
  origin: string;
  landscape: string;
}

/** Parse the portal settings; throws with field names (never the supplied values) when missing or invalid. */
export function parsePortalSettings(source: Readonly<Record<string, string | undefined>>): PortalSettings {
  const parsed = portalSchema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid error portal settings (${fields}). See .env.example.`);
  }
  return { origin: new URL(parsed.data.ERROR_PORTAL_URL).origin, landscape: parsed.data.LANDSCAPE };
}

export function problemType(settings: PortalSettings, id: EdgeProblemId): string {
  const { origin, landscape } = settings;
  return `${origin}/docs/${landscape}/${PROBLEM_PLATFORM}/${PROBLEM_SERVICE}/${PROBLEM_MODULE}/${PROBLEM_VERSION}/${id}`;
}

/** An `application/problem+json` response for one of this app's declared Problems. */
export function edgeProblem(
  id: EdgeProblemId,
  detail?: string,
  settings: PortalSettings = parsePortalSettings(process.env),
): Response {
  const { title, status } = EDGE_PROBLEMS[id];
  const body = { type: problemType(settings, id), title, status, ...(detail ? { detail } : {}) };
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' },
  });
}
