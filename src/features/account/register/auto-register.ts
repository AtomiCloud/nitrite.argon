import type { ApiResult, Failure } from '@/lib/api/problem';
import { baseUsername, usernameCandidates } from './auto-username';

export interface AutoRegisterDeps {
  /** POST User with this username. */
  create(username: string): Promise<ApiResult<unknown>>;
  /** Whether a zinc user already exists for the signed-in id (a concurrent request may have just created it). */
  exists(): Promise<boolean>;
}

export type AutoRegisterResult = { ok: true; username: string | null } | { ok: false; problem: Failure | null };

/**
 * Create the zinc user for a signed-in visitor who has none, without the /register username step.
 * - tries the derived name, then numbered ones, then a random suffix;
 * - a 409 means the name is taken OR a parallel request just created this very user: ask zinc before trying another;
 * - any other failure (stale session, zinc down, a refusal) stops here and the caller falls back to the manual form.
 */
export async function autoRegister(
  identity: { name?: string | null; email?: string | null },
  deps: AutoRegisterDeps,
  random?: () => string,
): Promise<AutoRegisterResult> {
  const candidates = usernameCandidates(baseUsername(identity), { random });
  let last: Failure | null = null;
  for (const username of candidates) {
    const r = await deps.create(username);
    if (r.ok) return { ok: true, username };
    last = r.problem;
    if (r.problem.status !== 409) return { ok: false, problem: r.problem };
    if (await deps.exists()) return { ok: true, username: null };
  }
  return { ok: false, problem: last };
}
