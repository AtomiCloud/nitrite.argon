import { StatusPill } from '@/features/trips/trip-bits';

/**
 * The app's own booking-status chip (same label and tone as the bookings list), a touch larger for the FAQ. The
 * wrapper marks it as the shared status label: the one place the FAQ keeps a chip below 16px (the readability test
 * exempts exactly `[data-status-chip]`).
 */
export function FaqStatus({ status }: { status: string }) {
  return (
    <span data-status-chip className="inline-flex">
      <StatusPill status={status} className="h-7 text-sm" />
    </span>
  );
}
