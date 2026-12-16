import { signOut } from '@logto/next/server-actions';
import { redirect } from 'next/navigation';
import { authMockEnabled, signInEnabled } from '@/lib/env.server';
import { logtoConfig } from '@/lib/auth/logto';

export const dynamic = 'force-dynamic';

/** POST only, so a cross-site link or prefetch cannot sign the user out. */
export async function POST() {
  if (authMockEnabled()) redirect('/');
  if (!signInEnabled()) redirect('/');
  const config = logtoConfig();
  await signOut(config, config.baseUrl);
}
