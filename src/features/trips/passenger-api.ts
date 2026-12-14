import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import type { PassengerPrincipalRes } from '@/lib/api/core/data-contracts';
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

/** Owned form fields → zinc's passenger request body. */
export function toPassengerRequest(f: PassengerFields) {
  return {
    fullName: f.fullName,
    gender: f.gender,
    passportNumber: f.passportNumber,
    passportExpiry: f.passportExpiry,
  };
}

export function toSavedPassenger(res: PassengerPrincipalRes): SavedPassenger {
  return { fullName: res.fullName ?? '' };
}

/** Data adapter for passenger mutations: the only place the dialogs reach the generated client. */
export function passengerApi(client: PassengerClient = browserApi()) {
  return {
    async create(userId: string, body: PassengerFields, failure: string): Promise<ApiResult<SavedPassenger>> {
      const r = await callApi(() => client.vPassengerCreate(userId, '1.0', toPassengerRequest(body)), failure);
      return r.ok ? { ok: true, data: toSavedPassenger(r.data) } : r;
    },
    async update(
      id: string,
      userId: string,
      body: PassengerFields,
      failure: string,
    ): Promise<ApiResult<SavedPassenger>> {
      const r = await callApi(() => client.vPassengerUpdate(id, '1.0', toPassengerRequest(body), { userId }), failure);
      return r.ok ? { ok: true, data: toSavedPassenger(r.data) } : r;
    },
    async remove(id: string, userId: string, failure: string): Promise<ApiResult<null>> {
      const r = await callApi(() => client.vPassengerDelete(id, '1.0', { userId }), failure);
      return r.ok ? { ok: true, data: null } : r;
    },
  };
}
