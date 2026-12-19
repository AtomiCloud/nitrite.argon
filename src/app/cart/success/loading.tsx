import { getTranslations } from 'next-intl/server';
import { SealLoader } from '@/components/brand/seal-loader';

/** While the booking is placed: the seal keeps watch, then the success page's seal cheers in the same spot. */
export default async function Loading() {
  const t = await getTranslations('actions');
  return <SealLoader label={t('loading')} />;
}
