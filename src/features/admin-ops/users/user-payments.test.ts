import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { PAYMENT_STATUSES, statusLabel } from './user-payments';

describe('staff payment statuses', () => {
  it.each([
    ['en', en],
    ['ms', ms],
    ['zh', zh],
  ])('every Airwallex state has plain words in %s, never the raw code', (_, catalog) => {
    const words = catalog.admin.users.paymentsCard.status as Record<string, string>;
    for (const s of PAYMENT_STATUSES) {
      expect(words[s], s).toBeTruthy();
      expect(words[s]).not.toMatch(/[A-Z]{2,}_/);
    }
  });

  it('a state with no words yet still reads as words', () => {
    expect(statusLabel('REQUIRES_SOMETHING_NEW')).toBe('Requires something new');
  });
});
