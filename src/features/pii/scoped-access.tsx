'use client';
import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { piiApi } from './api';
import { purposeForStatus } from './booking-purpose';
import { useReveals } from './reveal-provider';

/**
 * Staff task access to ONE booking's real values, with no typed username: complete a booking that needs manual
 * intervention, repair a completed booking's ticket, or handle the refund of a terminated/refunded one. zinc
 * audits every use and answers only while the booking's status allows the task. The values stay in memory and
 * hide again at their expiry, on navigation or with "Hide now". Renders nothing when no task applies.
 */
export function ScopedAccessButton({
  bookingId,
  status,
  className,
}: {
  bookingId: string;
  status: string | null | undefined;
  className?: string;
}) {
  const t = useTranslations('adminOps.pii.access');
  const reveals = useReveals();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const purpose = purposeForStatus(status);
  if (!purpose || reveals.getBooking(bookingId)) return null;

  async function open() {
    if (busy || !purpose) return;
    setBusy(true);
    setError(null);
    const ticket = reveals.begin();
    const r = await piiApi().bookingAccess(bookingId, purpose, t('failed'));
    setBusy(false);
    if (!r.ok) {
      setError(r.problem.code === 'pii_scope_not_applicable' ? t('notApplicable') : t('failed'));
      return;
    }
    if (reveals.putBooking(r.data, ticket) === 'expired') setError(t('failed'));
  }

  return (
    <div className="flex max-w-full shrink-0 flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        className={cn('max-lg:h-auto max-lg:min-h-11 max-lg:py-2 max-lg:whitespace-normal', className)}
        loading={busy}
        loadingLabel={t('working')}
        onClick={() => void open()}
        data-testid="scoped-access"
        data-purpose={purpose}
      >
        <ShieldCheck aria-hidden="true" />
        {t(purpose)}
      </Button>
      {error ? (
        <p role="alert" className="text-destructive text-[13px] leading-snug font-medium">
          {error}
        </p>
      ) : null}
    </div>
  );
}
