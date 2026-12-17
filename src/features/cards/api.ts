import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import { ContentType } from '@/lib/api/core/http-client';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { mapped, toCardSetup, toSavedCard, type WireCard, type WireSetup } from './mappers';
import type { CardSetup, SavedCard } from './model';

type CardClient = Pick<Api<unknown>, 'request'>;

/** Data adapter for the card client components: the only place they reach the generated client. */
export interface CardApi {
  current(failure: string): Promise<ApiResult<SavedCard | null>>;
  setup(failure: string): Promise<ApiResult<CardSetup>>;
  /** zinc reads the consent from the setup's own intent: the call takes no body. */
  complete(setupId: string, failure: string): Promise<ApiResult<SavedCard>>;
  remove(failure: string): Promise<ApiResult<null>>;
  reactivate(failure: string): Promise<ApiResult<SavedCard>>;
  /** "I have updated my card" from the emailed link: anonymous, authorised by the one-time token. */
  reactivateWithToken(token: string, failure: string): Promise<ApiResult<SavedCard>>;
}

export function cardApi(client: CardClient = browserApi()): CardApi {
  // zinc consumes JSON on every Card route, so even body-less calls say so
  const json = <T>(path: string, method: string, body?: unknown) =>
    client.request<T>({
      path,
      method,
      body: method === 'GET' ? undefined : (body ?? {}),
      secure: true,
      format: 'json',
      type: method === 'GET' ? undefined : ContentType.Json,
    });
  return {
    async current(failure) {
      const r = await mapped(
        callApi(() => json<WireCard>('/api/v1/Card', 'GET'), failure),
        toSavedCard,
      );
      if (!r.ok && r.problem.status === 404) return { ok: true, data: null };
      return r;
    },
    setup: failure =>
      mapped(
        callApi(() => json<WireSetup>('/api/v1/Card/setup', 'POST'), failure),
        toCardSetup,
      ),
    complete: (setupId, failure) =>
      mapped(
        callApi(
          () => json<WireCard>(`/api/v1/Card/setup/${encodeURIComponent(setupId)}/complete`, 'POST', {}),
          failure,
        ),
        toSavedCard,
      ),
    async remove(failure) {
      const r = await callApi(() => json<unknown>('/api/v1/Card', 'DELETE'), failure);
      return r.ok ? { ok: true, data: null } : r;
    },
    reactivateWithToken: (token, failure) =>
      mapped(
        callApi(() => json<WireCard>('/api/v1/Card/reactivate', 'POST', { token }), failure),
        toSavedCard,
      ),
    reactivate: failure =>
      mapped(
        callApi(() => json<WireCard>('/api/v1/Card/reactivate', 'POST', {}), failure),
        toSavedCard,
      ),
  };
}
