'use client';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Mascot } from '@/components/brand/mascot';
import { PendingResults } from '@/components/data/pending-results';
import { Button } from '@/components/ui/button';
import { DatePicker, DateRangePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ListFilter, Search } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
import { formatMoney, formatDateTime } from '@/lib/i18n/format';
import { parseZincDay } from '@/lib/time/date-picker';
import { toZincDate } from '@/lib/time/singapore';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { amountDirection, isBucket } from './mappers';
import type { WalletPrincipalRes } from './model';

/**
 * A transaction amount with its direction (Mobbin refs: Revolut, Mercury): a credit is `+$50.00` in green, a debit is
 * `−$12.00` (a true minus, U+2212) in ink, a move that leaves the usable balance alone has no sign. The screen-reader
 * word says which it is, since colour alone must not carry it.
 */
export function SignedAmount({
  amount,
  from,
  to,
  className,
}: {
  amount: number;
  from?: string | null;
  to?: string | null;
  className?: string;
}) {
  const { t, money } = useMoney();
  const direction = amountDirection(from, to);
  const text = money(Math.abs(amount));
  return (
    <span
      data-direction={direction}
      className={cn('tabular font-semibold', direction === 'credit' && 'text-success', className)}
    >
      {direction === 'credit' ? <span className="sr-only">{t('money.credit')} </span> : null}
      {direction === 'debit' ? <span className="sr-only">{t('money.debit')} </span> : null}
      <span aria-hidden={direction === 'none' ? undefined : true}>
        {direction === 'credit' ? '+' : direction === 'debit' ? '\u2212' : ''}
        {text}
      </span>
      {direction === 'none' ? null : <span className="sr-only">{text}</span>}
    </span>
  );
}

/** "Usable" → "Wallet", "BookingReserve" → "Held for booking": the bucket zinc names, in plain words. Unknown names pass through. */
export function BucketLabel({ value }: { value: string | null | undefined }) {
  const { t } = useMoney();
  if (!value) return <>—</>;
  return <>{isBucket(value) ? t(`money.buckets.${value}`) : value}</>;
}

export const panel = 'surface p-5 sm:p-7';
export function useMoney() {
  const t = useTranslations();
  const locale = useLocale() as SupportedLocale;
  return { t, locale, money: (n: number) => formatMoney(n, locale), date: (s: string) => formatDateTime(s, locale) };
}
/** "$48.50" with the cents smaller (Zing wallet ref). Falls back to plain text if there are no cents. */
export function BigMoney({ value, className }: { value: string; className?: string }) {
  const i = value.lastIndexOf('.');
  if (i < 0) return <span className={className}>{value}</span>;
  return (
    <span className={className}>
      {value.slice(0, i)}
      <span className="align-[0.62em] text-[0.5em] opacity-80">{value.slice(i)}</span>
    </span>
  );
}
/** Wallet balance (foodpanda pandapay / Careem wallet refs): navy block, big number, seal peeking. */
export function Balance({
  wallet,
  actions = true,
  canTopUp = true,
  canWithdraw = true,
}: {
  wallet: WalletPrincipalRes;
  actions?: boolean;
  /** zinc Payment/features: hide the buttons whose feature is off */
  canTopUp?: boolean;
  canWithdraw?: boolean;
}) {
  const { t, money } = useMoney();
  return (
    <section className="bg-block text-block-foreground relative overflow-hidden rounded-[1.75rem] p-6 sm:p-8">
      <Mascot
        mood="idle"
        className="pointer-events-none absolute right-6 -bottom-12 hidden w-44 sm:block"
        sizes="176px"
      />
      <div className="relative">
        <p className="text-xs font-bold tracking-[0.16em] uppercase opacity-75">{t('wallets.card.usable')}</p>
        <p className="font-display tabular mt-2 text-6xl leading-none font-extrabold tracking-tighter sm:text-7xl">
          <BigMoney value={money(wallet.usable)} />
        </p>
        <div className="mt-6 flex max-w-sm gap-6 text-xs">
          <div>
            <p className="opacity-70">{t('wallets.card.bookingReserve')}</p>
            <p className="font-display tabular mt-1 text-xl font-bold">{money(wallet.bookingReserve)}</p>
          </div>
          <div>
            <p className="opacity-70">{t('wallets.card.withdrawReserve')}</p>
            <p className="font-display tabular mt-1 text-xl font-bold">{money(wallet.withdrawReserve)}</p>
          </div>
        </div>
        {actions && (canTopUp || canWithdraw) && (
          <div className="mt-7 flex flex-wrap gap-3">
            {canTopUp && (
              <Button asChild variant="catch">
                <Link href="/wallets/deposit">{t('money.addMoney')}</Link>
              </Button>
            )}
            {canWithdraw && (
              <Button
                asChild
                variant="outline"
                className="border-block-foreground/30 text-block-foreground hover:border-block-foreground/60 bg-transparent shadow-none hover:bg-white/5"
              >
                <Link href="/withdrawals">{t('withdrawals.create.trigger')}</Link>
              </Button>
            )}
          </div>
        )}
      </div>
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
  /** `dateRange` is one From/To picker: `name` holds the first day, `endName` the last. */
  type?: 'date' | 'dateRange' | 'text';
  endName?: string;
  /** an example to show in the empty field (the label stays a short name, not a copy of the placeholder) */
  placeholder?: string;
  options?: { value: string; label: string }[];
}

const ALL = '__all__';

/** A themed select (the trips / discounts filter look). No filter ('') shows the field name; its "any" item is a sentinel. */
function FilterSelect({
  field,
  value,
  onChange,
}: {
  field: FilterField;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Select value={value} onValueChange={v => onChange(v === ALL ? '' : v)}>
      <SelectTrigger
        id={`filter-${field.name}`}
        className="bg-card min-h-11 w-full justify-start [&>[data-slot=select-value]]:flex-1 [&>[data-slot=select-value]]:text-left"
      >
        <ListFilter className="text-muted-foreground" aria-hidden="true" />
        <SelectValue placeholder={field.label} />
      </SelectTrigger>
      <SelectContent>
        {field.options!.map(o => (
          <SelectItem key={o.value || ALL} value={o.value || ALL}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const FilterPending = createContext<{ pending: boolean; run: (fn: () => void) => void }>({
  pending: false,
  run: fn => fn(),
});

/**
 * Wrap a list's `<Filters>` and its results: a filter change runs in a transition, so the results (and their count /
 * empty state) show pending from the keystroke until the new ones land. Pair with `<FilterResults>`.
 */
export function FilterScope({ children }: { children: React.ReactNode }) {
  const [pending, start] = useTransition();
  const value = useMemo(() => ({ pending, run: (fn: () => void) => start(fn) }), [pending]);
  return <FilterPending.Provider value={value}>{children}</FilterPending.Provider>;
}

/** The results of a `<FilterScope>`: dim + a delayed "Loading…" pill while a filter change is in flight. */
export function FilterResults({ children }: { children: React.ReactNode }) {
  return <PendingResults pending={useContext(FilterPending).pending}>{children}</PendingResults>;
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
  const { run } = useContext(FilterPending);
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
  function change(name: string, value: string, immediate: boolean, more: Record<string, string> = {}) {
    const next = { ...Object.fromEntries(new URLSearchParams(query)), ...draft, [name]: value, ...more, page: '1' };
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    const apply = () => {
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
      const url = `${pathname}?${q}`;
      if (clientSearch && name === 'search') window.history.replaceState(null, '', url);
      else run(() => router.replace(url, { scroll: false }));
    };
    if (immediate) apply();
    else timer.current = setTimeout(apply, 400);
  }
  const renderFields = (items: FilterField[]) =>
    items.map((f, i) => (
      <div
        key={f.name}
        className={cn(
          'grid min-w-0 gap-1.5',
          i === 0 && items.length <= 3 && !f.options && !f.type?.startsWith('date') && 'lg:col-span-2',
        )}
      >
        <Label id={`filter-${f.name}-label`} htmlFor={`filter-${f.name}`}>
          {f.label}
        </Label>
        {f.type === 'dateRange' && f.endName ? (
          <DateRangePicker
            id={`filter-${f.name}`}
            labelId={`filter-${f.name}-label`}
            placeholder={f.label}
            value={{
              from: parseZincDay(draft[f.name] ?? sp.get(f.name) ?? ''),
              to: parseZincDay(draft[f.endName] ?? sp.get(f.endName) ?? ''),
            }}
            onChange={range =>
              change(f.name, range.from ? toZincDate(range.from) : '', true, {
                [f.endName!]: range.to ? toZincDate(range.to) : '',
              })
            }
          />
        ) : f.options ? (
          <FilterSelect
            field={f}
            value={draft[f.name] ?? sp.get(f.name) ?? ''}
            onChange={v => change(f.name, v, true)}
          />
        ) : f.type === 'date' ? (
          <DatePicker
            id={`filter-${f.name}`}
            labelId={`filter-${f.name}-label`}
            clearable
            value={parseZincDay(draft[f.name] ?? sp.get(f.name) ?? '')}
            placeholder={f.label}
            onChange={day => change(f.name, day ? toZincDate(day) : '', true)}
          />
        ) : (
          <div className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              id={`filter-${f.name}`}
              placeholder={f.placeholder ?? f.label}
              autoComplete="off"
              enterKeyHint="search"
              spellCheck={false}
              className="h-11 pl-9"
              value={draft[f.name] ?? sp.get(f.name) ?? ''}
              onChange={e => change(f.name, e.target.value, false)}
            />
          </div>
        )}
      </div>
    ));
  return (
    <div className="surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
      {renderFields(collapseAdvanced ? fields.slice(0, 2) : fields)}
      {collapseAdvanced && fields.length > 2 && (
        <details
          className="sm:col-span-2 lg:col-span-4"
          open={fields.slice(2).some(f => !!sp.get(f.name) || (f.endName && !!sp.get(f.endName)))}
        >
          <summary className="text-primary min-h-11 cursor-pointer py-3 text-sm font-medium">
            {t('money.advancedFilters')}
          </summary>
          <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-3">{renderFields(fields.slice(2))}</div>
        </details>
      )}
    </div>
  );
}
