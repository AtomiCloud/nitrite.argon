'use client';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/**
 * Shows who was booked. argon put name + passport in the URL; here they stay
 * in sessionStorage (set by checkout) so passport numbers never land in
 * URLs, history or access logs.
 */
export function PassengerEcho({ bookingId }: { bookingId: string }) {
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return sessionStorage.getItem(`purchase:${bookingId}`);
      } catch {
        return null;
      }
    },
    () => null,
  );
  if (!raw) return null;
  let v: { name?: string; passport?: string } = {};
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  return (
    <p className="text-muted-foreground flex justify-center gap-3 text-sm" data-testid="passenger-echo">
      <span>{v.name}</span>
      <span className="uppercase">{v.passport}</span>
    </p>
  );
}
