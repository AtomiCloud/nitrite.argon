'use client';
import type { Booking, Passenger } from '@/features/trips/model';
import { useReveals } from './reveal-provider';

/**
 * Lay an active reveal over what zinc sent. While nothing is revealed (or the reveal is over) these return the
 * same object they got, masked values and all; the dialogs that ask staff to type a name read the overlaid one,
 * so they ask for the real name only once it is on screen. A booking is overlaid by the user's typed-username
 * reveal OR by scoped access to that one booking (a staff task, no username).
 */
export function useRevealedBooking(booking: Booking, masked: boolean): { booking: Booking; revealed: boolean } {
  const reveals = useReveals();
  const bundle = masked ? reveals.get(booking.userId) : null;
  const access = masked ? reveals.getBooking(booking.id) : null;
  const p = bundle?.bookingPassengers[booking.id] ?? access?.passenger;
  if (!p) return { booking, revealed: false };
  return {
    booking: {
      ...booking,
      // zinc sends no ticket link to staff; a reveal or scoped access is the only place it comes from
      ticketLink: bundle?.ticketLinks[booking.id] ?? access?.ticketLink ?? booking.ticketLink,
      passenger: {
        ...booking.passenger,
        fullName: p.fullName,
        passportNumber: p.passportNumber,
        passportExpiry: p.passportExpiry ?? booking.passenger.passportExpiry,
      },
    },
    revealed: true,
  };
}

export function useRevealedPassenger(
  passenger: Passenger,
  masked: boolean,
): { passenger: Passenger; revealed: boolean } {
  const bundle = useReveals().get(masked ? passenger.userId : null);
  const p = bundle?.passengers[passenger.id];
  if (!p) return { passenger, revealed: false };
  return {
    passenger: {
      ...passenger,
      fullName: p.fullName,
      passportNumber: p.passportNumber,
      passportExpiry: p.passportExpiry ?? passenger.passportExpiry,
    },
    revealed: true,
  };
}

/** The owner of a booking / the subject of a user page: their email, unmasked only while revealed. */
export function useRevealedEmail(userId: string | null | undefined, masked: boolean): string | null {
  return useReveals().get(masked ? userId : null)?.email ?? null;
}
