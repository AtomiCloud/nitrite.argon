import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ProblemState } from '@/components/problem-state';
import { CanonicalUrl } from '@/components/shell/canonical-url';
import { requireViewer } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { singaporeToday } from '@/lib/time/singapore';
import { LivePricingRefresh } from '@/features/pricing/live-refresh';
import { loadSchedules } from '@/features/schedules/load';
import { canonicalScheduleQuery, schedulesHref, type Direction } from '@/features/schedules/query';
import { SchedulesView } from '@/features/schedules/schedules-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('schedules');
  return { title: t('pageTitle') };
}

export default async function SchedulesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const date = one(sp.date);
  const direction = one(sp.direction);

  // A bare, past or invalid query renders the canonical day straight away and then fixes the address bar in place
  // (CanonicalUrl). No server redirect: a redirect is a navigation hop with no loading boundary, so on a slow network
  // the page area stayed empty until the second request landed.
  const canonical = canonicalScheduleQuery(date, direction);
  const query = canonical ?? { date: date!, direction: direction as Direction };
  const href = schedulesHref(query.date, query.direction);

  const viewer = await requireViewer(href);
  const data = await loadSchedules(viewer.session.accessToken, query.date, query.direction);

  return (
    <>
      {canonical && <CanonicalUrl href={href} />}
      <LivePricingRefresh />
      {data.ok ? (
        <SchedulesView
          data={data}
          today={singaporeToday().toString()}
          userId={viewer.user.principal.id ?? viewer.session.userId}
          isAdmin={viewer.isAdmin}
        />
      ) : (
        <ProblemState problem={data.problem} />
      )}
    </>
  );
}
