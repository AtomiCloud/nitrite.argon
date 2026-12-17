import 'server-only';
import { cookies } from 'next/headers';
import { autoRegister } from '@/features/account/register/auto-register';
import { callApi } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { authMockEnabled, autoOnboardingEnv } from '@/lib/env.server';
import type { Session } from './session';
import { syncBody } from './sync';

/**
 * Dev/e2e only (AUTH_MOCK=1): this cookie switches AUTO_ONBOARDING on for one browser, so the e2e suite can cover
 * both modes against one running app. Never read outside mock auth (`NODE_ENV` is inlined at build time).
 */
export const MOCK_AUTO_ONBOARD_COOKIE = 'ss-mock-auto-onboard';

/** The AUTO_ONBOARDING flag (default off), read per request so flipping the env needs no rebuild. */
export async function autoOnboardingEnabled(): Promise<boolean> {
  if (autoOnboardingEnv()) return true;
  if (authMockEnabled()) return (await cookies()).get(MOCK_AUTO_ONBOARD_COOKIE)?.value === '1';
  return false;
}

/**
 * Create the zinc user for this signed-in visitor. Returns true when a zinc user now exists for them (created here, or
 * by a parallel request), false when it could not be done and the /register form should take over.
 */
export async function autoOnboard(session: Session): Promise<boolean> {
  const api = zincApi(session.accessToken);
  const r = await autoRegister(session, {
    create: username =>
      callApi(() => api.vUserCreate('1', syncBody(session, username)), 'Failed to create your account'),
    exists: async () => (await callApi(() => api.vUserDetail2(session.userId, '1'), 'Failed to load your account')).ok,
  });
  return r.ok;
}
