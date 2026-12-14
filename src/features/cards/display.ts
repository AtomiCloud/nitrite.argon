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
