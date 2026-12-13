import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ProblemState } from '@/components/problem-state';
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

  const canonical = canonicalScheduleQuery(date, direction);
  if (canonical) redirect(schedulesHref(canonical.date, canonical.direction));

  const viewer = await requireViewer(schedulesHref(date!, direction as Direction));
  const data = await loadSchedules(viewer.session.accessToken, date!, direction as Direction);

  return (
    <>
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
