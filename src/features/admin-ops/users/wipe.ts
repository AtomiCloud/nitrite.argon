import type { UserPrincipalRes } from '@/lib/api/core/data-contracts';
import type { Failure, WipeConflictReason } from '@/lib/api/problem';

/**
 * A wipe rewrites the username to 'deleted-xxxxxxxx'. The zinc UserRes does not
 * (yet) expose `wipedAt`, so a username beginning with 'deleted-' is the
 * reliable signal that an account has already been wiped. Pending swagger
 * regeneration — see the PR summary.
 */
export const WIPED_USERNAME_PREFIX = 'deleted-';

export function isWipedUser(user: Pick<UserPrincipalRes, 'username'> | null | undefined): boolean {
  return (user?.username ?? '').startsWith(WIPED_USERNAME_PREFIX);
}

/**
 * The wipe-conflict reason of a 409 failure. The API adapter already narrowed
 * the payload; null means a generic failure message applies.
 */
export function wipeConflictReason(failure: Pick<Failure, 'payload'> | null | undefined): WipeConflictReason | null {
  return failure?.payload?.type === 'userWipeConflict' ? failure.payload.reason : null;
}
