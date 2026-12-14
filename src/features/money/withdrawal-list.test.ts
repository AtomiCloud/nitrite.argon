import { describe, it, expect } from 'vitest';
import type { WithdrawalPrincipalRes } from '@/lib/api/core/data-contracts';
import {
  WITHDRAWAL_FETCH_LIMIT,
  WITHDRAWAL_PAGE_SIZE,
  pageFromParam,
  paginateWithdrawals,
  totalPages,
  withdrawalMatchesSearch,
} from './withdrawal-list';

// Vitest pulls in `@/lib/i18n` for some neighboring modules; warm all
// three dictionaries so tests that exercise locale-tagged paths don't
// race the catalog loader.

function makeRow(overrides: Partial<WithdrawalPrincipalRes> = {}): WithdrawalPrincipalRes {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    createAt: '2025-01-01T00:00:00Z',
    status: { status: 'Pending' },
    record: { amount: 10, payNowNumber: null, method: 'PayNow' },
    complete: { completedAt: '', note: null, receipt: null },
    ...overrides,
  } as WithdrawalPrincipalRes;
}

describe('WITHDRAWAL_PAGE_SIZE', () => {
  it('is the documented 20 rows per page', () => {
    // Arrange: inputs are inline
    // Act
    const pageSize = WITHDRAWAL_PAGE_SIZE;
    // Assert
    expect(pageSize).toBe(20);
  });

  it('WITHDRAWAL_FETCH_LIMIT is a positive integer larger than PAGE_SIZE', () => {
    // Arrange: inputs are inline
    // Act
    const fetchLimit = WITHDRAWAL_FETCH_LIMIT;
    const isInteger = Number.isInteger(fetchLimit);
    // Assert
    expect(fetchLimit).toBeGreaterThan(WITHDRAWAL_PAGE_SIZE);
    expect(isInteger).toBe(true);
  });
});

describe('pageFromParam', () => {
  it('reads a well-formed page number', () => {
    // Arrange: inputs are inline
    // Act
    const first = pageFromParam('1');
    const second = pageFromParam('2');
    const oneThirtySeven = pageFromParam('137');
    // Assert
    expect(first).toBe(1);
    expect(second).toBe(2);
    expect(oneThirtySeven).toBe(137);
  });

  it('defaults to page 1 when the param is absent or blank', () => {
    // Arrange: inputs are inline
    // Act
    const absent = pageFromParam(null);
    const undefinedParam = pageFromParam(undefined);
    const empty = pageFromParam('');
    const blank = pageFromParam('   ');
    // Assert
    expect(absent).toBe(1);
    expect(undefinedParam).toBe(1);
    expect(empty).toBe(1);
    expect(blank).toBe(1);
  });

  it('defaults to page 1 for non-positive and non-integer values', () => {
    // Arrange: inputs are inline
    // Act
    const zero = pageFromParam('0');
    const negative = pageFromParam('-3');
    const fractional = pageFromParam('1.5');
    const infinite = pageFromParam('Infinity');
    const notANumber = pageFromParam('NaN');
    // Assert
    expect(zero).toBe(1);
    expect(negative).toBe(1);
    expect(fractional).toBe(1);
    expect(infinite).toBe(1);
    expect(notANumber).toBe(1);
  });

  it('rejects partially-numeric junk rather than reading a prefix', () => {
    // Arrange: inputs are inline
    // Act
    // parseInt would have read "3abc" as 3; a page number is a whole
    // number or it is nonsense.
    const junkSuffix = pageFromParam('3abc');
    const junk = pageFromParam('abc');
    const exponent = pageFromParam('1e3'); // Number() accepts exponent form
    // Assert
    expect(junkSuffix).toBe(1);
    expect(junk).toBe(1);
    expect(exponent).toBe(1000);
  });

  it('round-trips the page a deep link would carry', () => {
    // Arrange
    const url = new URL('https://x/withdrawals?status=Pending&page=4');
    // Act
    const page = pageFromParam(url.searchParams.get('page'));
    // Assert
    expect(page).toBe(4);
  });

  it('feeds paginateWithdrawals directly — a junk param shows page 1, not an empty list', () => {
    // Arrange
    const rows = Array.from({ length: 45 }, (_, i) => i);
    // Act
    const page = pageFromParam('garbage');
    const out = paginateWithdrawals(rows, page, WITHDRAWAL_PAGE_SIZE);
    // Assert
    expect(out).toEqual(rows.slice(0, 20));
  });
});

describe('withdrawalMatchesSearch', () => {
  it('matches everything when the search term is empty or whitespace', () => {
    // Arrange
    const row = makeRow();
    // Act
    const empty = withdrawalMatchesSearch(row, '');
    const blank = withdrawalMatchesSearch(row, '   ');
    // Assert
    expect(empty).toBe(true);
    expect(blank).toBe(true);
  });

  it('matches by withdrawal id substring (case-insensitive)', () => {
    // Arrange
    const row = makeRow({ id: 'aaaaBBBB-cccc-DDDD-eeee-ffffFFFFffff' });
    // Act
    const lower = withdrawalMatchesSearch(row, 'bbbb');
    const upper = withdrawalMatchesSearch(row, 'FFFF');
    const miss = withdrawalMatchesSearch(row, 'no-match-here');
    // Assert
    expect(lower).toBe(true);
    expect(upper).toBe(true);
    expect(miss).toBe(false);
  });

  it('matches by PayNow number for PayNow rows', () => {
    // Arrange
    const row = makeRow({ record: { amount: 10, payNowNumber: '91234567', method: 'PayNow' } });
    // Act
    const hit = withdrawalMatchesSearch(row, '9123');
    const miss = withdrawalMatchesSearch(row, '9999');
    // Assert
    expect(hit).toBe(true);
    expect(miss).toBe(false);
  });

  it('matches by payout confirmation number when present', () => {
    // Arrange
    const row = makeRow({ payout: { fee: 0, reconcileAttempts: 0, confirmationNumber: 'CONF-ABC-123' } });
    // Act
    const partial = withdrawalMatchesSearch(row, 'abc');
    const prefix = withdrawalMatchesSearch(row, 'CONF');
    const miss = withdrawalMatchesSearch(row, 'XYZ');
    // Assert
    expect(partial).toBe(true);
    expect(prefix).toBe(true);
    expect(miss).toBe(false);
  });

  it('matches by the row amount as a numeric string', () => {
    // Arrange
    const row = makeRow({ record: { amount: 12.5, payNowNumber: null, method: 'CardRefund' } });
    // Act
    const whole = withdrawalMatchesSearch(row, '12');
    const exact = withdrawalMatchesSearch(row, '12.5');
    const miss = withdrawalMatchesSearch(row, '999');
    // Assert
    expect(whole).toBe(true);
    expect(exact).toBe(true);
    expect(miss).toBe(false);
  });

  it('returns false when no field matches', () => {
    // Arrange
    const row = makeRow({ id: 'zzz', record: { amount: 1, payNowNumber: null, method: 'PayNow' } });
    // Act
    const matches = withdrawalMatchesSearch(row, 'xyz');
    // Assert
    expect(matches).toBe(false);
  });

  it('treats a missing confirmation number as no-match rather than throwing', () => {
    // Arrange
    const row = makeRow({ payout: { fee: 0, reconcileAttempts: 0 } });
    // Act
    const matches = withdrawalMatchesSearch(row, 'anything');
    // Assert
    expect(matches).toBe(false);
  });
});

describe('paginateWithdrawals', () => {
  const rows = Array.from({ length: 25 }, (_ignored, i) => makeRow({ id: `row-${String(i + 1).padStart(2, '0')}` }));

  it('returns the first 20 rows on page 1 of a 25-row set with pageSize 20', () => {
    // Arrange: `rows` is the 25-row set built once for this block
    // Act
    const out = paginateWithdrawals(rows, 1, 20);
    // Assert
    expect(out).toHaveLength(20);
    expect(out[0].id).toBe('row-01');
    expect(out[19].id).toBe('row-20');
  });

  it('returns the trailing 5 rows on page 2', () => {
    // Arrange: `rows` is the 25-row set built once for this block
    // Act
    const out = paginateWithdrawals(rows, 2, 20);
    // Assert
    expect(out).toHaveLength(5);
    expect(out[0].id).toBe('row-21');
    expect(out[4].id).toBe('row-25');
  });

  it('returns an empty array for an out-of-range page', () => {
    // Arrange: `rows` is the 25-row set built once for this block
    // Act
    const out = paginateWithdrawals(rows, 99, 20);
    // Assert
    expect(out).toEqual([]);
  });

  it('returns an empty array for non-positive page numbers', () => {
    // Arrange: `rows` is the 25-row set built once for this block
    // Act
    const zero = paginateWithdrawals(rows, 0, 20);
    const negative = paginateWithdrawals(rows, -1, 20);
    // Assert
    expect(zero).toEqual([]);
    expect(negative).toEqual([]);
  });

  it('returns an empty array for non-positive page sizes', () => {
    // Arrange: `rows` is the 25-row set built once for this block
    // Act
    const out = paginateWithdrawals(rows, 1, 0);
    // Assert
    expect(out).toEqual([]);
  });

  it('returns the full array when pageSize exceeds the length', () => {
    // Arrange: `rows` is the 25-row set built once for this block
    // Act
    const out = paginateWithdrawals(rows, 1, 100);
    // Assert
    expect(out).toHaveLength(25);
  });

  it('returns an empty array for empty input', () => {
    // Arrange: inputs are inline
    // Act
    const out = paginateWithdrawals([], 1, 20);
    // Assert
    expect(out).toEqual([]);
  });
});

describe('totalPages', () => {
  it('renders an empty set as 1 empty page (so "Page 1 of 1" stays truthful)', () => {
    // Arrange: inputs are inline
    // Act
    const pages = totalPages([], 20);
    // Assert
    expect(pages).toBe(1);
  });

  it('ceils the page count upward so a partial final page is reachable', () => {
    // Arrange
    const rows = Array.from({ length: 25 });
    // Act
    const pages = totalPages(rows, 20);
    // Assert
    expect(pages).toBe(2);
  });

  it('returns 1 for an exact-multiple set', () => {
    // Arrange
    const rows = Array.from({ length: 20 });
    // Act
    const pages = totalPages(rows, 20);
    // Assert
    expect(pages).toBe(1);
  });

  it('degrades to 1 on non-positive page sizes', () => {
    // Arrange
    const rows = Array.from({ length: 25 });
    const pageSize = 0;
    // Act
    const pages = totalPages(rows, pageSize);
    // Assert
    expect(pages).toBe(1);
  });
});
