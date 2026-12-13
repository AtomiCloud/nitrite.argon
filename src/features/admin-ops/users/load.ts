import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { UserPrincipalRes, UserRes } from '@/lib/api/core/data-contracts';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';

export interface UserFilters {
  username: string;
  userId: string;
  email: string;
}

/** Same cap as argon: the directory is a search box, not a pager. */
export const USER_LIMIT = 100;

/** Port of argon routes/users/+page.ts: empty filters are omitted. */
export async function loadUsers(accessToken: string, filters: UserFilters): Promise<ApiResult<UserPrincipalRes[]>> {
  const t = await getTranslations('errors.load');
  const query: { Limit: number; Username?: string; Id?: string; Email?: string } = { Limit: USER_LIMIT };
  if (filters.username) query.Username = filters.username;
  if (filters.userId) query.Id = filters.userId;
  if (filters.email) query.Email = filters.email;
  return callApi(() => zincApi(accessToken).vUserDetail('1', query), t('users'));
}

/** Port of argon routes/users/[user_id]/+page.ts. */
export async function loadUser(accessToken: string, userId: string): Promise<ApiResult<UserRes>> {
  const t = await getTranslations('errors.load');
  return callApi(() => zincApi(accessToken).vUserDetail2(userId, '1'), t('user'));
}
