import { handleSignIn } from '@logto/next/server-actions';
import { redirect } from 'next/navigation';
import { logtoConfig } from '@/lib/auth/logto';
import { SIGN_IN_UNAVAILABLE } from '@/lib/auth/unavailable';
import { signInEnabled } from '@/lib/env.server';

export const dynamic = 'force-dynamic';

/** Logto redirect target. Stores the tokens in the session cookie, then goes to postRedirectUri. */
export async function GET(request: Request) {
  if (!signInEnabled()) redirect(SIGN_IN_UNAVAILABLE);
  const config = logtoConfig();
  const { searchParams } = new URL(request.url);
  await handleSignIn(config, searchParams);
  redirect('/');
}
