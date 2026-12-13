import { getTranslations } from 'next-intl/server';
import { requireAdmin, requireOwner } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { singaporeToday } from '@/lib/time/singapore';
import { defaultMonth, recentMonths, monthParam } from '@/features/insights/invoices/invoices';
import { loadInvoices } from '@/features/insights/invoices/load';
import { InvoicesView } from '@/features/insights/invoices/invoices-view';

export async function generateMetadata() {
  const t = await getTranslations('invoices');
  return { title: t('title') };
}

export default async function InvoicesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin('/partners/invoices');
  const viewer = await requireOwner('/partners/invoices');
  const date = singaporeToday();
  const today = { year: date.year, month: date.month, day: date.day };
  const months = recentMonths(defaultMonth(today));
  const selected = one((await searchParams).month);
  const month = months.find(m => monthParam(m) === selected) ?? months[0];
  const data = await loadInvoices(viewer.session.accessToken, monthParam(month));
  return <InvoicesView key={monthParam(month)} data={data} month={month} months={months} today={today} />;
}
