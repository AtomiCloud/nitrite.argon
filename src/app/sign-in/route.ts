import { signIn } from '@logto/next/server-actions';
import { redirect } from 'next/navigation';
import { authMockEnabled, signInEnabled } from '@/lib/env.server';
import { CALLBACK_PATH, logtoConfig } from '@/lib/auth/logto';
import { SIGN_IN_UNAVAILABLE } from '@/lib/auth/unavailable';
import { safeReturnTo } from '@/lib/auth/return-to';

export const dynamic = 'force-dynamic';

/** GET /sign-in?returnTo=/path → Logto hosted sign-in → /callback → returnTo. */
export async function GET(request: Request) {
  const returnTo = safeReturnTo(new URL(request.url).searchParams.get('returnTo'));
  if (authMockEnabled()) redirect(returnTo);
  if (!signInEnabled()) redirect(SIGN_IN_UNAVAILABLE);
  const config = logtoConfig();
  await signIn(config, {
    redirectUri: `${config.baseUrl}${CALLBACK_PATH}`,
    postRedirectUri: `${config.baseUrl}${returnTo}`,
  });
}
