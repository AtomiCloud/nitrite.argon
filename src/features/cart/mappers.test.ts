import { describe, expect, it } from 'vitest';
import type { CartLine } from './model';
import { toCartQuote, toQuoteBody, toSubmitBody, toSubmitResult } from './mappers';

const l = (over: Partial<CartLine> = {}): CartLine => ({
  id: 'a',
  date: '11-03-2027',
  time: '08:30:00',
  direction: 'WToJ',
  passenger: { fullName: 'TAN', gender: 'M', passportNumber: 'K1', passportExpiry: '14-08-2031' },
  priority: true,
  canBoost: true,
  ...over,
});

describe('cart wire mappers', () => {
  it('builds the quote body without local fields or costs', () => {
    // Arrange
    const lines = [l()];
    // Act
    const body = toQuoteBody(lines);
    // Assert
    expect(body).toEqual({
      lines: [
        {
          date: '11-03-2027',
          time: '08:30:00',
          direction: 'WToJ',
          passenger: { fullName: 'TAN', gender: 'M', passportExpiry: '14-08-2031', passportNumber: 'K1' },
          priority: true,
        },
      ],
    });
  });

  it('builds the submit body with each line cost and the confirmed total', () => {
    // Arrange
    const lines = [l(), l({ id: 'b', priority: false })];
    // Act
    const body = toSubmitBody(lines, ['15.00', '12'], '27');
    // Assert
    expect(body.expectedTotal).toBe('27');
    expect(body.lines.map(x => x.expectedCost)).toEqual(['15.00', '12']);
    expect(body.lines[1].priority).toBe(false);
  });

  it('maps a quote and tolerates missing fields', () => {
    // Arrange
    const wire = {
      lines: [
        { index: 0, price: { final: 12 }, priorityFee: 3, cost: '15', problems: ['past_cutoff'] },
        { price: null, cost: undefined, problems: null },
      ],
      total: '15',
    };
    // Act
    const q = toCartQuote(wire);
    // Assert
    expect(q.total).toBe('15');
    expect(q.totalAmount).toBe(15);
    expect(q.lines[0]).toEqual({ index: 0, ticket: 12, priorityFee: 3, cost: '15', problems: ['past_cutoff'] });
    expect(q.lines[1]).toEqual({ index: 1, ticket: 0, priorityFee: 0, cost: '', problems: [] });
  });

  it('reads a submission, and rejects a 200 that is not one', () => {
    // Arrange
    const good = { submissionId: 's1', bookingIds: ['b1', 'b2'], lineCount: 2, total: '27' };
    // Act + Assert
    expect(toSubmitResult(good)).toEqual({ submissionId: 's1', bookingIds: ['b1', 'b2'], lineCount: 2, total: '27' });
    expect(toSubmitResult(null)).toBeNull();
    expect(toSubmitResult({ submissionId: 's1', bookingIds: [] })).toBeNull();
    expect(toSubmitResult({ bookingIds: ['b1'] })).toBeNull();
  });
});
