import type { CardStatus, SavedCard } from './model';
import type { Tone } from '@/components/data/status-badge';

const BRANDS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  american_express: 'American Express',
  unionpay: 'UnionPay',
  jcb: 'JCB',
  discover: 'Discover',
  diners: 'Diners Club',
};

/** "visa" → "Visa"; unknown brands are title-cased; a missing brand is null (the view says "Card"). */
export function brandLabel(brand: string | null): string | null {
  const key = brand?.trim().toLowerCase();
  if (!key) return null;
  return BRANDS[key] ?? key.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/** "12/29"; null when zinc has no expiry yet (a card that is still pending). */
export function expiryLabel(month: number | null, year: number | null): string | null {
  if (month == null || year == null) return null;
  return `${String(month).padStart(2, '0')}/${String(year % 100).padStart(2, '0')}`;
}

export const STATUS_TONE: Record<CardStatus, Tone> = {
  Active: 'success',
  Pending: 'warning',
  Invalid: 'danger',
  Removed: 'neutral',
  Unknown: 'neutral',
};

/** A card the site can show as "on file": Active or Invalid (Pending/Removed are in-between states). */
export function isOnFile(card: SavedCard | null): card is SavedCard {
  return card != null && (card.status === 'Active' || card.status === 'Invalid');
}

/**
 * True when the card's expiry month is before the month of `date` (a card is good through the end of its expiry
 * month). A card with no expiry on record is not treated as expired. Used to stop a booking being offered on a card
 * that will not be valid when we buy the ticket.
 */
export function cardExpiresBefore(card: Pick<SavedCard, 'expMonth' | 'expYear'>, date: Date): boolean {
  if (card.expMonth == null || card.expYear == null) return false;
  return card.expYear * 12 + (card.expMonth - 1) < date.getFullYear() * 12 + date.getMonth();
}

/**
 * True when the card has expired, or its expiry month ends within `days` days of `now` (a card is good through the
 * end of its expiry month). A card with no expiry on record is never "expiring". Drives the amber "replace it before
 * your trip" line (Mobbin ref: Klook profile's orange subline).
 */
export function cardExpiresSoon(card: Pick<SavedCard, 'expMonth' | 'expYear'>, now: Date, days = 30): boolean {
  if (card.expMonth == null || card.expYear == null) return false;
  // day 0 of the next month = the last day of the expiry month
  const endOfExpiry = new Date(card.expYear, card.expMonth, 0, 23, 59, 59, 999);
  return endOfExpiry.getTime() <= now.getTime() + days * 86_400_000;
}
