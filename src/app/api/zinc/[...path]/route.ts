import { getAccessToken } from '@logto/next/server-actions';
import { NextResponse, type NextRequest } from 'next/server';
import { authMockEnabled, zincApiUrl } from '@/lib/env.server';
import { apiResource, logtoConfig } from '@/lib/auth/logto';

export const dynamic = 'force-dynamic';

/**
 * Same-origin proxy from client components to zinc. It attaches the
 * signed-in user's bearer token server-side (the token never reaches JS),
 * so client code keeps using the generated client (src/lib/api/browser.ts).
 * zinc still authorizes every call; this proxy only authenticates.
 */
const FORWARD_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language'];
const FORWARD_RESPONSE_HEADERS = ['content-type', 'content-disposition', 'cache-control'];

function sameOrigin(request: NextRequest): boolean {
  // Browsers send Sec-Fetch-Site on every fetch; reject cross-site writes (CSRF).
  const site = request.headers.get('sec-fetch-site');
  if (site != null) return site === 'same-origin' || site === 'none';
  const origin = request.headers.get('origin');
  return origin == null || origin === request.nextUrl.origin;
}

async function bearer(): Promise<string | null> {
  if (authMockEnabled()) return 'mock-access-token';
  try {
    return await getAccessToken(logtoConfig(), apiResource());
  } catch {
    return null;
  }
}

async function forward(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (request.method !== 'GET' && request.method !== 'HEAD' && !sameOrigin(request)) {
    return NextResponse.json({ type: 'csrf', title: 'Forbidden', status: 403 }, { status: 403 });
  }
  // Only zinc's versioned API is reachable through here.
  if (path[0] !== 'api' || !/^v\d+(\.\d+)?$/.test(path[1] ?? '')) {
    return NextResponse.json({ type: 'not_found', title: 'Not Found', status: 404 }, { status: 404 });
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
    return NextResponse.json(
      { type: 'upstream_unreachable', title: 'Service unavailable', status: 502, detail: 'Could not reach the API' },
      { status: 502 },
    );
  }

  const out = new Headers();
  for (const h of FORWARD_RESPONSE_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) out.set(h, v);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
