import 'server-only';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { zincApiUrl } from '@/lib/env.server';
import { getInputs, getSettings, getKtmbFareHistory, list, type ApiContext } from './invoice-api';
import { byMonthDescending } from './invoices';

/** Invoice/HTML endpoints are absent from the generated zinc SDK. */
export async function loadInvoices(accessToken: string, month: string) {
  const t = await getTranslations();
  const ctx: ApiContext = {
    baseUrl: zincApiUrl(),
    accessToken,
    fetch: (url, init) => fetch(url, { ...init, cache: 'no-store' }),
  };
  const [inputs, settings, stored, fares] = await Promise.all([
    getInputs(ctx, month, t('invoices.errors.inputs')),
    getSettings(ctx, t('invoices.errors.settings')),
    list(ctx, t('invoices.errors.list')),
    getKtmbFareHistory(ctx, t('invoices.fare.errors.history')),
  ]);
  if ([inputs, settings, stored, fares].some(r => !r.ok && r.reauth)) {
    redirect(`/sign-in?${new URLSearchParams({ returnTo: `/partners/invoices?month=${month}` })}`);
  }
  return {
    inputs: inputs.ok ? inputs.value : null,
    settings: settings.ok ? settings.value : null,
    stored: stored.ok ? [...stored.value].sort(byMonthDescending) : [],
    fares: fares.ok ? fares.value : [],
    errors: {
      inputs: inputs.ok ? null : inputs.message,
      settings: settings.ok ? null : settings.message,
      stored: stored.ok ? null : stored.message,
      fares: fares.ok ? null : fares.message,
    },
  };
}

export type InvoicePageData = Awaited<ReturnType<typeof loadInvoices>>;
