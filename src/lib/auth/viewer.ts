import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import type { UserRes } from '@/lib/api/core/data-contracts';
import { callApi, type Failure } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { getSession, type Session } from './session';
import { isAdmin, isOwner, sameRoles } from './roles';
import { syncBody } from './sync';
import { autoOnboardingEnabled, autoOnboard } from './onboarding';

export type ViewerState =
  | { status: 'anonymous' }
  | { status: 'unregistered'; session: Session }
  | { status: 'error'; session: Session; problem: Failure }
  | { status: 'ready'; session: Session; user: UserRes };

/** What a page needs about the signed-in, registered user. */
export interface Viewer {
  session: Session;
  user: UserRes;
  isAdmin: boolean;
  isOwner: boolean;
}

/**
 * Session + zinc user, cached per request. Mirrors argon's
 * +layout.server.ts: a zinc user that is missing means "go register", and a
 * zinc copy whose id/email/roles drifted from the token gets re-synced
 * (PUT User/{id}, body tokens only while fresh; see ./sync.ts). A 401 from
 * zinc means the Logto session is stale: treat it as signed out so the page
 * sends the user through sign-in again. Unlike argon, a zinc outage is an
 * error, not a bounce to /register.
 */
export const getViewer = cache(async (): Promise<ViewerState> => {
  const session = await getSession();
  if (session == null) return { status: 'anonymous' };

  const api = zincApi(session.accessToken);
  const read = () => callApi(() => api.vUserDetail2(session.userId, '1'), 'Failed to load your account');
  let r = await read();
  if (!r.ok && r.problem.status === 404 && (await autoOnboardingEnabled())) {
    // AUTO_ONBOARDING: no zinc profile yet, so make one instead of sending the visitor to /register. If that does not
    // work out, the manual form below is still there.
    const made = await autoOnboard(session);
    if (made) r = await read();
  }
  if (!r.ok) {
    if (r.problem.status === 401) return { status: 'anonymous' };
    if (r.problem.status === 404) return { status: 'unregistered', session };
    return { status: 'error', session, problem: r.problem };
  }

  const p = r.data.principal;
  const stale =
    p.id !== session.userId ||
    (session.email != null && p.email !== session.email) ||
    p.roles == null ||
    !sameRoles(p.roles, session.roles);
  if (stale) {
    const sync = await callApi(
      () => api.vUserUpdate(session.userId, '1', syncBody(session, p.username)),
      'Failed to update user',
    );
    if (!sync.ok && sync.problem.status === 401) return { status: 'anonymous' };
    // any other sync failure is best effort, as in argon: it must not block the page
  }
  return { status: 'ready', session, user: r.data };
});

function signInPath(returnTo?: string): string {
  return returnTo ? `/sign-in?${new URLSearchParams({ returnTo })}` : '/sign-in';
}

/**
 * Gate for every signed-in page. Call it at the top of the page (not only in
 * a layout: layouts do not re-run on client navigation).
 */
export async function requireViewer(returnTo?: string): Promise<Viewer> {
  const v = await getViewer();
  switch (v.status) {
    case 'anonymous':
      redirect(signInPath(returnTo));
    case 'unregistered':
      redirect('/register');
    case 'error':
      throw new Error(v.problem.message);
    case 'ready':
      return {
        session: v.session,
        user: v.user,
        isAdmin: isAdmin(v.session.roles),
        isOwner: isOwner(v.session.roles),
      };
  }
}

/** Admin pages 404 for everyone else (argon's guardAdmin: do not advertise them). */
export async function requireAdmin(returnTo?: string): Promise<Viewer> {
  const v = await requireViewer(returnTo);
  if (!v.isAdmin) notFound();
  return v;
}

/** Owner-only commercial views (argon's guardOwner). */
export async function requireOwner(returnTo?: string): Promise<Viewer> {
  const v = await requireViewer(returnTo);
  if (!v.isOwner) notFound();
  return v;
}
