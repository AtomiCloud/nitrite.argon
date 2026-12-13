import { requireAdmin, requireOwner } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { ProblemState } from '@/components/problem-state';
import { defaultRange, monthDay, dayIso, wireMonth, validDay } from '@/features/insights/query';
import { urlMonthBound } from '@/features/insights/partners/partners';
import { loadPartners } from '@/features/insights/partners/load';
import { PartnersView } from '@/features/insights/partners/partners-view';
export default async function PartnersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin('/partners');
  const viewer = await requireOwner('/partners');
  const sp = await searchParams;
  const defaults = defaultRange();
  const fromMonth = urlMonthBound(one(sp.from));
  const toMonth = urlMonthBound(one(sp.to));
  let from = fromMonth ? monthDay(fromMonth) : defaults.from;
  let to = toMonth ? monthDay(toMonth, true) : defaults.to;
  // Existing shared links keep their month-bound semantics. Optional exact
  // days preserve the legacy day picker without losing it on refresh.
  const exactFrom = validDay(one(sp.fromDay));
  const exactTo = validDay(one(sp.toDay));
  if (exactFrom && wireMonth(exactFrom) === wireMonth(from)) from = exactFrom;
  if (exactTo && wireMonth(exactTo) === wireMonth(to)) to = exactTo;
  if (dayIso(from) > dayIso(to)) {
    from = defaults.from;
    to = defaults.to;
  }
  const data = await loadPartners(viewer.session.accessToken, one(sp.selected) ?? '', from, to);
  if (!data.ok) return <ProblemState problem={data.problem} />;
  return (
    <PartnersView
      key={`${data.selected}/${from}/${to}`}
      {...data}
      from={from}
      to={to}
      fromMonth={wireMonth(from)}
      toMonth={wireMonth(to)}
    />
  );
}
