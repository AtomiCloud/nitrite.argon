import { handleSignIn } from '@logto/next/server-actions';
import { redirect } from 'next/navigation';
import { logtoConfig } from '@/lib/auth/logto';

export const dynamic = 'force-dynamic';

/** Logto redirect target. Stores the tokens in the session cookie, then goes to postRedirectUri. */
export async function GET(request: Request) {
  const config = logtoConfig();
  const { searchParams } = new URL(request.url);
  await handleSignIn(config, searchParams);
  redirect('/');
}
