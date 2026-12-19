'use client';
import { FilterX, Search, Ticket } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { RowList } from '@/components/data/row-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { DiscountPrincipalRes } from '@/lib/api/core/data-contracts';
import { DISCOUNT_COLS, DiscountCard, DiscountListHead } from './discount-card';
import { DiscountFormDialog } from './discount-form-dialog';
import { discountsHref, EMPTY_FILTERS, hasActiveFilters, type DiscountFilters } from './logic';
import { DISCOUNT_MATCH_MODES, DISCOUNT_STATUSES, DISCOUNT_TYPES } from './status';

const ANY = '__any';

export function DiscountsView({ discounts, filters }: { discounts: DiscountPrincipalRes[]; filters: DiscountFilters }) {
  const t = useTranslations('adminOps.discounts');
  const tl = useTranslations('discounts.list');
  const ts = useTranslations('status');
  const tf = useTranslations('fields');
  const ta = useTranslations('actions');
  const tb = useTranslations('busy');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [resetting, startReset] = useTransition();
  const [search, setSearch] = useState(filters.search);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [seenSearch, setSeenSearch] = useState(filters.search);
  if (seenSearch !== filters.search) {
    setSeenSearch(filters.search);
    setSearch(filters.search);
  }

  const go = (next: DiscountFilters) => startTransition(() => router.replace(discountsHref(next), { scroll: false }));
  const reset = () => startReset(() => router.replace(discountsHref(EMPTY_FILTERS), { scroll: false }));
  const patch = (p: Partial<DiscountFilters>) => go({ ...filters, ...p });

  const onSearch = (v: string) => {
    setSearch(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => patch({ search: v }), 300);
  };

  const select = (
    key: 'disabled' | 'discountType' | 'matchMode',
    label: string,
    values: readonly string[],
    labelOf: (v: string) => string,
  ) => (
    <Select value={filters[key] || ANY} onValueChange={v => patch({ [key]: v === ANY ? '' : v })}>
      <SelectTrigger
        className="h-11 w-full data-[size=default]:h-11 md:h-10 md:data-[size=default]:h-10 lg:w-52"
        aria-label={label}
        data-testid={`filter-${key}`}
      >
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>
          {label}: {t('filterAny')}
        </SelectItem>
        {values.map(v => (
          <SelectItem key={v} value={v}>
            {labelOf(v)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <PageContainer>
      <PageHeader title={t('pageTitle')} description={t('pageDescription')} actions={<DiscountFormDialog />} />

      <div role="search" aria-label={t('filtersLabel')} className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            type="search"
            className="h-11 pl-9 md:h-10"
            aria-label={ta('search')}
            placeholder={ta('search')}
            value={search}
            onChange={e => onSearch(e.target.value)}
            data-testid="filter-search"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
          {select('disabled', tf('status'), DISCOUNT_STATUSES, v => ts(`discountEnabled.${v}`))}
          {select('discountType', tl('discountType'), DISCOUNT_TYPES, v => ts(`discountType.${v}`))}
          {select('matchMode', tl('matchMode'), DISCOUNT_MATCH_MODES, v => ts(`discountMode.${v}`))}
        </div>
        {hasActiveFilters(filters) ? (
          <Button
            variant="ghost"
            className="h-11 md:h-10"
            loading={resetting}
            loadingLabel={tb('resetting')}
            onClick={reset}
          >
            <FilterX aria-hidden="true" />
            {t('reset')}
          </Button>
        ) : null}
      </div>

      <p className="text-muted-foreground -mt-3 text-sm" aria-live="polite" data-testid="discount-count">
        {t('count', { count: discounts.length })}
      </p>

      {discounts.length === 0 ? (
        <EmptyState icon={Ticket} title={tl('notFound')} />
      ) : (
        <RowList
          cols={DISCOUNT_COLS}
          head={<DiscountListHead />}
          label={t('pageTitle')}
          busy={pending || resetting}
          data-testid="discount-list"
        >
          {discounts.map(d => (
            <DiscountCard key={d.id} discount={d} />
          ))}
        </RowList>
      )}
    </PageContainer>
  );
}
