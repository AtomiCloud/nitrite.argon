'use client';
import { useTranslations } from 'next-intl';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { AnnouncementCard } from './announcement-card';
import { FEE_TYPES, type FeeType } from './fee';
import { FeeSection } from './fee-section';
import type { FeesData } from './load';
import { WithdrawalSettings } from './withdrawal-settings';

export function FeesView({ data }: { data: FeesData }) {
  const t = useTranslations('adminOps.fees');
  const queues = Object.fromEntries(FEE_TYPES.map(x => [x, data.types[x].queue])) as Record<
    FeeType,
    FeesData['types'][FeeType]['queue']
  >;
  return (
    <PageContainer>
      <PageHeader title={t('pageTitle')} description={t('pageDescription')} />
      {FEE_TYPES.map(type => (
        <FeeSection key={type} type={type} data={data.types[type]} />
      ))}
      <WithdrawalSettings settings={data.settings} failed={data.settingsFailed} />
      <AnnouncementCard queues={queues} />
    </PageContainer>
  );
}
