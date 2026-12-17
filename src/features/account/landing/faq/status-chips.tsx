import { FaqStatus } from './status-chip';
import { faqT } from './ui';

/** "Each ticket shows a status, for example": the real chips from the bookings list. */
export async function StatusChips() {
  const t = await faqT();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="text-base font-semibold">{t('bb.status.label')}</span>
      <FaqStatus status="Pending" />
      <FaqStatus status="Buying" />
      <FaqStatus status="Completed" />
    </div>
  );
}
