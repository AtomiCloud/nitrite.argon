import { StatusPill } from '@/features/trips/trip-bits';

/** The app's own booking-status chip (same label and tone as the bookings list), a touch larger for the FAQ. */
export function FaqStatus({ status }: { status: string }) {
  return <StatusPill status={status} className="h-7 text-sm" />;
}
