import { Hourglass } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** Informational, calm tone: pre-orders for unreleased KTMB times stay bookable. */
export function ReleaseBadge() {
  const t = useTranslations('bookings.release');
  return (
    <span className="border-info-border bg-info-soft text-info-soft-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium">
      <Hourglass className="size-3" aria-hidden="true" />
      {t('badge')}
    </span>
  );
}

export function ReleaseNotice() {
  const t = useTranslations('bookings.release');
  return (
    <div
      role="status"
      className="border-info-border bg-info-soft text-info-soft-foreground flex items-start gap-3 rounded-xl border p-4"
    >
      <Hourglass className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-0.5">
        <p className="font-semibold">{t('noticeTitle')}</p>
        <p className="text-sm">{t('noticeBody')}</p>
      </div>
    </div>
  );
}
