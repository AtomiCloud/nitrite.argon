import { faqT, Chip } from './ui';

/** "Each ticket is either Purchased or Pending": the two states, as the pills used across the app. */
export async function StatusChips() {
  const t = await faqT();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="text-[15px] font-semibold">{t('bb.status.label')}</span>
      <Chip tone="success">{t('bb.status.purchased')}</Chip>
      <Chip tone="warning">{t('bb.status.pending')}</Chip>
    </div>
  );
}
