import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { canTerminate, TERMINATE_CUTOFF_MINUTES } from '@/features/trips/status';
import { OUTCOMES, WORD_KEYS, TERMINATE_HOURS } from './status-model';
const catalogs = { en, ms, zh };
const names = ['en', 'ms', 'zh'] as const;

describe('Customer outcomes and refunds', () => {
  it.each(names)('%s explains every outcome and word in plain language', name => {
    const { statuses, words } = catalogs[name].landing.faq.bb;
    expect(
      Object.values(statuses.items)
        .map(item => item.title)
        .sort(),
    ).toEqual(Object.values(catalogs[name].status.booking).sort());
    expect(Object.keys(statuses.items)).toEqual(OUTCOMES);
    for (const k of OUTCOMES) {
      expect(statuses.items[k].title).toBeTruthy();
      expect(statuses.items[k].line.length).toBeGreaterThan(10);
    }
    for (const k of WORD_KEYS) {
      expect(words.items[k].term).toBeTruthy();
      expect(words.items[k].line.length).toBeGreaterThan(8);
    }
  });
  it.each(names)('%s uses the product cutoff everywhere and distinguishes holds from refunds', name => {
    const { q4, q5, words } = catalogs[name].landing.faq.bb;
    for (const line of [q4.lead, q4.afterRule, q5.rows.paid.line2, words.items.returnTicket.line])
      expect(line).toContain('{hours}');
    expect(q5.rows.none.line2).toMatch(/hold|tahanan|预授权/);
    expect(q5.rows.refund.line2).toMatch(/50%/);
    expect(q5.rows.refund.line2).toMatch(/SGD 5|5 新元/);
  });
  it('says 2 hours, the same cutoff the terminate button uses', () => {
    // arrange: departure 12-12-2026 09:30 Singapore time = 01:30Z, so the cutoff is 23:30Z the day before
    const cutoff = Date.parse('2026-12-11T23:30:00Z');
    // act
    const atCutoff = canTerminate('12-12-2026', '09:30:00', new Date(cutoff));
    const afterCutoff = canTerminate('12-12-2026', '09:30:00', new Date(cutoff + 1000));
    // assert
    expect(TERMINATE_HOURS).toBe(2);
    expect(TERMINATE_CUTOFF_MINUTES).toBe(TERMINATE_HOURS * 60);
    expect(atCutoff).toBe(true);
    expect(afterCutoff).toBe(false);
  });
  it.each(names)(
    '%s: no KTMB cancellation charge anywhere in the FAQ or the policy and terms (owner: termination fee only)',
    name => {
      // arrange
      const text = JSON.stringify([
        catalogs[name].landing.faq,
        catalogs[name].legal.policy,
        catalogs[name].legal.terms,
      ]);
      // act + assert
      expect(text).not.toMatch(/cancellation charge|caj pembatalan|取消费/i);
    },
  );
});

describe('card-only wording: hold released vs money returned, the original card', () => {
  it.each(names)(
    '%s: refund and the refund detail name the original card, the sharing lead never narrows the table',
    name => {
      // arrange
      const bb = catalogs[name].landing.faq.bb as unknown as {
        q5: { rows: { refund: { line: string } }; good: { g4: string } };
        q7: { lead: string };
      };
      // act + assert: "original card" (en) / "kad asal" (ms) / "原银行卡" (zh) or the card you paid with
      const original = /original card|kad asal|原银行卡|card you paid with|kad yang anda gunakan|您付款所用的/;
      expect(bb.q5.rows.refund.line).toMatch(/original card|kad asal|原银行卡/);
      expect(bb.q5.good.g4).toMatch(original);
      // the short lead promises only "never sold" (the table below lists every party and purpose)
      expect(bb.q7.lead).not.toMatch(/booking and payment|tempahan dan bayaran|订票和付款/i);
    },
  );

  it.each(names)('%s: card-only policy and terms release the hold and refund only what was charged', name => {
    // arrange
    const lg = catalogs[name].legal as unknown as {
      policy: { ticketRefundsItem1CardOnly: string };
      terms: { deliveryItem1CardOnly: string; limitationsBody2CardOnly: string; registrationBody2: string };
    };
    // act + assert
    for (const text of [
      lg.policy.ticketRefundsItem1CardOnly,
      lg.terms.deliveryItem1CardOnly,
      lg.terms.limitationsBody2CardOnly,
    ]) {
      expect(text).toMatch(/hold on your card|pegangan pada kad|预授权/);
    }
    expect(lg.terms.registrationBody2).toMatch(/Google/);
  });
});
