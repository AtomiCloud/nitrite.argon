'use server';
import { getTranslations } from 'next-intl/server';
import { callApi, type Failure } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { getSession } from '@/lib/auth/session';
import { syncBody } from '@/lib/auth/sync';
import { createUserBody } from '../marketing-consent';
import { usernameErrors } from './username';

export type CreateAccountResult =
  | { ok: true }
  /** The Logto session is stale: the page sends the user through sign-in again. */
  | { ok: false; reason: 'unauthorized' }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'problem'; problem: Failure };

/**
 * POST User. Runs on the server so it follows the same token rules as the
 * layout sync (src/lib/auth/sync.ts): the bearer is the CURRENT access token,
 * and the ID/access tokens go in the body only while the ID token is fresh.
 * `marketingConsent` is the optional DurianCloud-marketing box (false unless ticked). A 401 means the session went stale: sign in again, do not show an error.
 */
export async function createAccount(username: string, marketingConsent = false): Promise<CreateAccountResult> {
  if (usernameErrors(username).length > 0) return { ok: false, reason: 'invalid' };
  const session = await getSession();
  if (session == null) return { ok: false, reason: 'unauthorized' };

  const t = await getTranslations('auth');
  const api = zincApi(session.accessToken);
  const r = await callApi(
    () => api.vUserCreate('1', createUserBody(syncBody(session, username), marketingConsent)),
    t('createError'),
  );
  if (r.ok) return { ok: true };
  if (r.problem.status === 401) return { ok: false, reason: 'unauthorized' };
  return { ok: false, reason: 'problem', problem: r.problem };
}
