import 'server-only';
import { paymentFeatures, zincCardGateway } from '@/features/cards/gateway';
import type { Booking } from './model';
import { isCardBooking, type ViewerCard } from './payment-chip';

/**
 * The viewer's own saved card, for the payment chips ("Waiting" vs "Paused - update your card"). Asked only when the
 * page shows a card booking and the viewer is not an admin (an admin sees other people's bookings, not their card).
 * Anything that cannot be answered is null: the chips then show their neutral wording and never a false "Paused".
 */
export async function loadViewerCard(
  accessToken: string,
  isAdmin: boolean,
  bookings: readonly Pick<Booking, 'paymentMethod'>[],
): Promise<ViewerCard> {
  if (isAdmin || !bookings.some(isCardBooking)) return null;
  if (!(await paymentFeatures()).card) return null;
  const r = await zincCardGateway(accessToken, 'Card unavailable').current();
  if (!r.ok) return null;
  return r.data == null ? 'None' : r.data.status;
}
