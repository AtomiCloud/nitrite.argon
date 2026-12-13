import { signIn } from '@logto/next/server-actions';
import { redirect } from 'next/navigation';
import { authMockEnabled } from '@/lib/env.server';
import { CALLBACK_PATH, logtoConfig } from '@/lib/auth/logto';
import { safeReturnTo } from '@/lib/auth/return-to';

export const dynamic = 'force-dynamic';

/** GET /sign-in?returnTo=/path → Logto hosted sign-in → /callback → returnTo. */
export async function GET(request: Request) {
  const returnTo = safeReturnTo(new URL(request.url).searchParams.get('returnTo'));
  if (authMockEnabled()) redirect(returnTo);
  const config = logtoConfig();
  await signIn(config, {
    redirectUri: `${config.baseUrl}${CALLBACK_PATH}`,
    postRedirectUri: `${config.baseUrl}${returnTo}`,
  });
}
