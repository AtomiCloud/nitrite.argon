'use client';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
import { formatMoney, formatDateTime } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import type { WalletPrincipalRes } from '@/lib/api/core/data-contracts';

export const panel = 'bg-card rounded-3xl border p-5 shadow-xs sm:p-7';
export function useMoney() {
  const t = useTranslations();
  const locale = useLocale() as SupportedLocale;
  return { t, locale, money: (n: number) => formatMoney(n, locale), date: (s: string) => formatDateTime(s, locale) };
}
export function Balance({ wallet, actions = true }: { wallet: WalletPrincipalRes; actions?: boolean }) {
  const { t, money } = useMoney();
  return (
    <section className="bg-primary text-primary-foreground overflow-hidden rounded-3xl p-6 sm:p-8">
      <p className="text-sm opacity-80">{t('wallets.card.usable')}</p>
      <p className="tabular mt-2 text-5xl font-semibold tracking-tighter sm:text-6xl">{money(wallet.usable)}</p>
      <div className="mt-6 grid grid-cols-2 gap-4 border-t border-current/20 pt-4 text-xs">
        <div>
          <p className="opacity-75">{t('wallets.card.bookingReserve')}</p>
          <p className="tabular mt-1 text-lg">{money(wallet.bookingReserve)}</p>
        </div>
        <div>
          <p className="opacity-75">{t('wallets.card.withdrawReserve')}</p>
          <p className="tabular mt-1 text-lg">{money(wallet.withdrawReserve)}</p>
        </div>
      </div>
      {actions && (
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="secondary">
            <Link href="/wallets/deposit">{t('money.addMoney')}</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/withdrawals">{t('withdrawals.create.trigger')}</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
export function WithdrawalStatus({ status }: { status?: string | null }) {
  const { t } = useMoney();
  const tones: Record<string, Tone> = {
    Pending: 'warning',
    Processing: 'info',
    Completed: 'success',
    Cancel: 'danger',
    Rejected: 'danger',
    RequireManualIntervention: 'danger',
  };
  return (
    <StatusBadge tone={tones[status ?? ''] ?? 'neutral'}>
      {t.has(`withdrawals.status.${status}`) ? t(`withdrawals.status.${status}`) : (status ?? '—')}
    </StatusBadge>
  );
}
export interface FilterField {
  name: string;
  label: string;
  type?: 'date' | 'text';
  options?: { value: string; label: string }[];
}
export function toDateInput(s: string) {
  return /^\d{2}-\d{2}-\d{4}$/.test(s) ? s.split('-').reverse().join('-') : '';
}
export function fromDateInput(s: string) {
  return s ? s.split('-').reverse().join('-') : '';
}

/** Back/forward re-seeds from URL; text is debounced, dates/selects apply immediately. */
export function Filters({
  fields,
  clientSearch = false,
  collapseAdvanced = false,
}: {
  fields: FilterField[];
  clientSearch?: boolean;
  collapseAdvanced?: boolean;
}) {
  const { t } = useMoney();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const query = sp.toString();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [previousQuery, setPreviousQuery] = useState(query);
  if (query !== previousQuery) {
    setPreviousQuery(query);
    setDraft(Object.fromEntries(new URLSearchParams(query)));
  }
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [query],
  );
  function change(name: string, value: string, immediate: boolean) {
    const next = { ...Object.fromEntries(new URLSearchParams(query)), ...draft, [name]: value, page: '1' };
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    const apply = () => {
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
      const url = `${pathname}?${q}`;
      if (clientSearch && name === 'search') window.history.replaceState(null, '', url);
      else router.replace(url, { scroll: false });
    };
    if (immediate) apply();
    else timer.current = setTimeout(apply, 400);
  }
  const renderFields = (items: FilterField[]) =>
    items.map(f => (
      <div key={f.name} className="grid min-w-0 gap-1.5">
        <Label htmlFor={`filter-${f.name}`}>{f.label}</Label>
        {f.options ? (
          <select
            id={`filter-${f.name}`}
            className="bg-background h-11 min-w-0 rounded-md border px-3 text-sm"
            value={draft[f.name] ?? sp.get(f.name) ?? ''}
            onChange={e => change(f.name, e.target.value, true)}
          >
            {f.options.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ) : (
          <Input
            id={`filter-${f.name}`}
            className="h-11"
            type={f.type ?? 'text'}
            value={
              f.type === 'date'
                ? toDateInput(draft[f.name] ?? sp.get(f.name) ?? '')
                : (draft[f.name] ?? sp.get(f.name) ?? '')
            }
            onChange={e =>
              change(f.name, f.type === 'date' ? fromDateInput(e.target.value) : e.target.value, f.type === 'date')
            }
          />
        )}
      </div>
    ));
  return (
    <div className="bg-card grid gap-3 rounded-2xl border p-4 sm:grid-cols-2 lg:grid-cols-4">
      {renderFields(collapseAdvanced ? fields.slice(0, 2) : fields)}
      {collapseAdvanced && fields.length > 2 && (
        <details className="sm:col-span-2 lg:col-span-4" open={fields.slice(2).some(f => !!sp.get(f.name))}>
          <summary className="text-primary min-h-11 cursor-pointer py-3 text-sm font-medium">
            {t('money.advancedFilters')}
          </summary>
          <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-3">{renderFields(fields.slice(2))}</div>
        </details>
      )}
    </div>
  );
}
