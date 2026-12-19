import { NextResponse, type NextRequest } from 'next/server';
import { authMockEnabled, signInEnabled } from '@/lib/env.server';
import { apiResource, logtoConfig } from '@/lib/auth/logto';
import { SESSION_ENDED_HEADER } from '@/lib/auth/session-ended';
import { refreshOnce, refreshSession, sessionCookieName, setCookieValue } from '@/lib/auth/refresh';

/**
 * Keep the Logto session fresh before anything renders (see src/lib/auth/refresh.ts for why). When the access token
 * in the session cookie has expired this trades the refresh token for a new one HERE, where cookies are writable:
 * the browser gets the new cookie in the response, and the page, route handler or server action that runs next sees
 * it in the request (so it does not refresh a second time). A refresh token Logto no longer accepts ends the
 * session: the cookie is dropped, the visitor is anonymous, and the normal sign-in redirect takes over.
 */
export async function proxy(request: NextRequest) {
  if (authMockEnabled() || !signInEnabled()) return NextResponse.next();
  const config = logtoConfig();
  const name = sessionCookieName(config);
  const cookie = request.cookies.get(name)?.value;
  if (!cookie) return NextResponse.next();

  const outcome = await refreshOnce(cookie, () => refreshSession(request.headers, config, apiResource()));

  if (outcome.kind === 'fresh') {
    const value = setCookieValue(outcome.setCookie, name);
    if (value != null) request.cookies.set(name, decodeURIComponent(value));
    const response = NextResponse.next({ request: { headers: request.headers } });
    for (const line of outcome.setCookie) response.headers.append('set-cookie', line);
    return response;
  }
  if (outcome.kind === 'dead') {
    request.cookies.delete(name);
    const response = NextResponse.next({ request: { headers: request.headers } });
    response.headers.set(SESSION_ENDED_HEADER, '1');
    response.cookies.set(name, '', {
      path: '/',
      maxAge: 0,
      httpOnly: true,
      sameSite: 'lax',
      secure: config.cookieSecure,
    });
    return response;
  }
  return NextResponse.next();
}

export const config = {
  // Pages, route handlers and server actions. Not the build output or images, and not the sign-in handshake itself
  // (it owns the cookie while it runs) or the health probe.
  matcher: [
    '/((?!_next/static|_next/image|brand/|sign-in|callback|sign-out|api/health|.*\\.(?:png|jpe?g|webp|avif|svg|gif|ico|woff2?|css|js|map|txt|xml|mp4|json)$).*)',
  ],
};
