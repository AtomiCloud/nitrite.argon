import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ProblemState } from '@/components/problem-state';
import { requireAdmin } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { DiscountsView } from '@/features/admin-ops/discounts/discounts-view';
import { loadDiscounts } from '@/features/admin-ops/discounts/load';
import { discountsHref, newestFirst, parseFilters } from '@/features/admin-ops/discounts/logic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.discounts');
  return { title: t('pageTitle') };
}

export default async function DiscountsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters = parseFilters({
    search: one(sp.search),
    discountType: one(sp.discountType),
    matchMode: one(sp.matchMode),
    disabled: one(sp.disabled),
  });
  const viewer = await requireAdmin(discountsHref(filters));
  const r = await loadDiscounts(viewer.session.accessToken, filters);
  if (!r.ok) return <ProblemState problem={r.problem} />;
  return <DiscountsView discounts={newestFirst(r.data)} filters={filters} />;
}
