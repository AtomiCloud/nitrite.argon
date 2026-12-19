import { messages } from './test-messages';
import { describe, it, expect } from 'vitest';
// the schemas are zod/mini; $ZodError is the shared base class of classic and mini errors
import { $ZodError as ZodError } from 'zod/v4/core';
import { makeTransferSchema } from './transfer';

// Importing `makeTransferSchema` pulls in `$lib/i18n`, which registers the
// en/zh/ms catalogs and runs svelte-i18n `init` at module load. Warm all three
// dictionaries so the standalone formatter the schema uses can resolve every
// `validation.transfer.*` key.

function issueFor(locale: 'en' | 'zh' | 'ms', field: 'amount' | 'desc', value: unknown): string {
  try {
    makeTransferSchema(messages(locale)).parse(value);
  } catch (e) {
    if (e instanceof ZodError) {
      const issue = e.issues.find(i => i.path[0] === field);
      if (issue) return issue.message;
      throw new Error(`no issue on ${field}`);
    }
    throw e;
  }
  throw new Error('expected validation to fail');
}

// AC5 — the admin transfer (AdminIn/AdminOut/Promo) validation messages are
// sourced from the catalog and rendered in the active locale. These forms are
// only reachable behind authenticated backend data (a user detail page), so they
// cannot be exercised in the hermetic Playwright suite; this asserts the same
// `.ts` schema factory those components consume produces localized copy.
describe('makeTransferSchema — localized validation messages (AC5)', () => {
  it('renders the amount error per-locale, never English under zh/ms', () => {
    // Arrange
    const tooLow = { amount: 0, desc: 'a valid description' };
    // Act
    const enMessage = issueFor('en', 'amount', tooLow);
    const zhMessage = issueFor('zh', 'amount', tooLow);
    const msMessage = issueFor('ms', 'amount', tooLow);
    const distinctRenderings = new Set(['en', 'zh', 'ms'].map(l => issueFor(l as 'en', 'amount', tooLow))).size;
    // Assert
    expect(enMessage).toBe('Amount must be greater than 0');
    expect(zhMessage).toBe('金额必须大于 0');
    expect(msMessage).toBe('Jumlah mestilah lebih daripada 0');

    // The English source literal must not leak into the translated locales.
    expect(zhMessage).not.toContain('Amount must be');
    expect(msMessage).not.toContain('Amount must be');

    // All three renderings are genuinely distinct — proof the copy is localized.
    expect(distinctRenderings).toBe(3);
  });

  it('localizes the description-length error too', () => {
    // Arrange
    const tooShort = { amount: 5, desc: 'x' };
    // Act
    const enMessage = issueFor('en', 'desc', tooShort);
    const zhMessage = issueFor('zh', 'desc', tooShort);
    const msMessage = issueFor('ms', 'desc', tooShort);
    // Assert
    expect(enMessage).toBe('Description must be at least 2 characters long');
    expect(zhMessage).toBe('描述至少需要 2 个字符');
    expect(msMessage).toBe('Penerangan mestilah sekurang-kurangnya 2 aksara');
  });
});
