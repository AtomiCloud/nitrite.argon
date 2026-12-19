import { getAccessToken } from '@logto/next/server-actions';
import { NextResponse, type NextRequest } from 'next/server';
import { authMockEnabled, signInEnabled, zincApiUrl } from '@/lib/env.server';
import { apiResource, logtoConfig } from '@/lib/auth/logto';
import { SESSION_ENDED_HEADER } from '@/lib/auth/session-ended';
import { edgeProblem } from '@/lib/api/edge-problem';

export const dynamic = 'force-dynamic';

/**
 * Same-origin proxy from client components to zinc. It attaches the
 * signed-in user's bearer token server-side (the token never reaches JS),
 * so client code keeps using the generated client (src/lib/api/browser.ts).
 * zinc still authorizes every call; this proxy only authenticates.
 */
// idempotency-key: zinc's purchase and submit-lines replay a retry that carries the same key instead of booking twice
const FORWARD_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language', 'idempotency-key'];
const FORWARD_RESPONSE_HEADERS = ['content-type', 'content-disposition', 'cache-control', 'retry-after'];

function sameOrigin(request: NextRequest): boolean {
  // Browsers send Sec-Fetch-Site on every fetch; reject cross-site writes (CSRF).
  const site = request.headers.get('sec-fetch-site');
  if (site != null) return site === 'same-origin' || site === 'none';
  const origin = request.headers.get('origin');
  return origin == null || origin === request.nextUrl.origin;
}

async function bearer(): Promise<string | null> {
  if (authMockEnabled()) return 'mock-access-token';
  if (!signInEnabled()) return null;
  try {
    return await getAccessToken(logtoConfig(), apiResource());
  } catch {
    return null;
  }
}

async function forward(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (request.method !== 'GET' && request.method !== 'HEAD' && !sameOrigin(request)) {
    return edgeProblem('csrf');
  }
  // Only zinc's versioned API is reachable through here.
  if (path[0] !== 'api' || !/^v\d+(\.\d+)?$/.test(path[1] ?? '')) {
    return edgeProblem('not_found');
  }

  const target = `${zincApiUrl()}/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;
  const headers = new Headers();
  for (const h of FORWARD_REQUEST_HEADERS) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  const token = await bearer();
  if (token) headers.set('authorization', `Bearer ${token}`);

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
    });
  } catch {
    return edgeProblem('upstream_unreachable', 'Could not reach the API');
  }

  const out = new Headers();
  for (const h of FORWARD_RESPONSE_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) out.set(h, v);
  }
  // zinc refused a bearer we sent: the session is over (see session-ended.ts), so the browser can sign in again
  if (upstream.status === 401 && token) out.set(SESSION_ENDED_HEADER, '1');
  return new NextResponse(upstream.body, { status: upstream.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
