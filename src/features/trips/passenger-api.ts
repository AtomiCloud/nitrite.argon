import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';

/** Passenger form fields as the feature sees them; mapped to the zinc request here. */
export interface PassengerFields {
  fullName: string;
  gender: string;
  passportNumber: string;
  /** dd-MM-yyyy */
  passportExpiry: string;
}

export interface SavedPassenger {
  fullName: string;
}

type PassengerClient = Pick<Api<unknown>, 'vPassengerCreate' | 'vPassengerUpdate' | 'vPassengerDelete'>;

/** Data adapter for passenger mutations: the only place the dialogs reach the generated client. */
export function passengerApi(client: PassengerClient = browserApi()) {
  return {
    async create(userId: string, body: PassengerFields, failure: string): Promise<ApiResult<SavedPassenger>> {
      const r = await callApi(() => client.vPassengerCreate(userId, '1.0', body), failure);
      return r.ok ? { ok: true, data: { fullName: r.data.fullName ?? '' } } : r;
    },
    async update(
      id: string,
      userId: string,
      body: PassengerFields,
      failure: string,
    ): Promise<ApiResult<SavedPassenger>> {
      const r = await callApi(() => client.vPassengerUpdate(id, '1.0', body, { userId }), failure);
      return r.ok ? { ok: true, data: { fullName: r.data.fullName ?? '' } } : r;
    },
    async remove(id: string, userId: string, failure: string): Promise<ApiResult<null>> {
      const r = await callApi(() => client.vPassengerDelete(id, '1.0', { userId }), failure);
      return r.ok ? { ok: true, data: null } : r;
    },
  };
}
