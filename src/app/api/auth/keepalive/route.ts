import { getAccessToken } from '@logto/next/server-actions';
import { NextResponse } from 'next/server';
import { authMockEnabled, signInEnabled } from '@/lib/env.server';
import { apiResource, logtoConfig } from '@/lib/auth/logto';
import { edgeProblem } from '@/lib/api/edge-problem';

export const dynamic = 'force-dynamic';

/**
 * Route handlers can write cookies; server components cannot. The shell pings
 * this once per page load so a refreshed (possibly rotated) refresh token is
 * persisted to the session cookie instead of being lost after an RSC render.
 */
export async function POST() {
  if (authMockEnabled()) return NextResponse.json({ ok: true });
  if (!signInEnabled()) return edgeProblem('session_expired');
  try {
    await getAccessToken(logtoConfig(), apiResource());
    return NextResponse.json({ ok: true });
  } catch {
    return edgeProblem('session_expired');
  }
}
