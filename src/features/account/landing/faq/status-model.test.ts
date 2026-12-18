import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { BOOKING_STATUSES, canTerminate, TERMINATE_CUTOFF_MINUTES } from '@/features/trips/status';
import {
  ACTION_GROUPS,
  actionRows,
  canCancel,
  canTerminateStatus,
  GLOSSARY_STATUSES,
  MONEY_PHASES,
  STATUS_PATH,
  TERMINATE_HOURS,
  WORD_KEYS,
} from './status-model';

const catalogs = { en, ms, zh } as const;
const names = ['en', 'ms', 'zh'] as const;

describe('the glossary covers the real statuses', () => {
  it('lists every status the app knows, once', () => {
    // arrange
    const real = [...BOOKING_STATUSES].sort();
    // act
    const listed = [...GLOSSARY_STATUSES].sort();
    // assert
    expect(listed).toEqual(real);
  });

  it.each(names)('%s: every status has a one-line meaning and a real chip label', name => {
    // arrange
    const { statuses } = catalogs[name].landing.faq.bb;
    // act + assert
    for (const s of GLOSSARY_STATUSES) {
      expect(statuses.status[s].length, `${name} ${s}`).toBeGreaterThan(10);
      expect(catalogs[name].status.booking[s]).toBeTruthy();
    }
  });

  it.each(names)('%s: every word has a term and a line', name => {
    // arrange
    const words = catalogs[name].landing.faq.bb.words.items;
    // act + assert
    for (const k of WORD_KEYS) {
      expect(words[k].term.length).toBeGreaterThan(1);
      expect(words[k].line.length).toBeGreaterThan(10);
    }
  });
});

describe('the status answer tells a path', () => {
  it('starts with the usual path, Pending to Buying to Completed, and ends with the two rare checks', () => {
    // arrange
    const { usual, ended, rare } = STATUS_PATH;
    // act + assert
    expect(usual).toEqual(['Pending', 'Buying', 'Completed']);
    expect(ended).toEqual(['Cancelled', 'Terminated', 'Refunded', 'Duplicate']);
    expect(rare).toEqual(['Recovering', 'RequireManualIntervention']);
  });

  it.each(names)('%s: each part of the path has its own heading', name => {
    // arrange
    const groups = catalogs[name].landing.faq.bb.statuses.groups;
    // act + assert
    for (const k of Object.keys(STATUS_PATH)) expect((groups as Record<string, string>)[k]?.length).toBeGreaterThan(3);
  });
});

describe('what you can do, by status', () => {
  it('lets you cancel a Pending booking and nothing else', () => {
    // arrange
    const all = [...BOOKING_STATUSES];
    // act
    const cancellable = all.filter(canCancel);
    // assert
    expect(cancellable).toEqual(['Pending']);
  });

  it('lets you terminate a Completed ticket and nothing else', () => {
    // arrange
    const all = [...BOOKING_STATUSES];
    // act
    const terminable = all.filter(canTerminateStatus);
    // assert
    expect(terminable).toEqual(['Completed']);
  });

  it('puts every status in exactly one row', () => {
    // arrange
    const flat = ACTION_GROUPS.flatMap(g => [...g.statuses]).sort();
    // act + assert
    expect(flat).toEqual([...BOOKING_STATUSES].sort());
  });

  it('names each row by what you can do: cancel (Pending), terminate (Completed), nothing (the rest)', () => {
    // arrange
    const kinds = Object.fromEntries(ACTION_GROUPS.map(g => [g.kind, actionRows()[ACTION_GROUPS.indexOf(g)]]));
    // act + assert
    expect(kinds.cancel).toMatchObject({ statuses: ['Pending'], cancel: true, terminate: false });
    expect(kinds.terminate).toMatchObject({ statuses: ['Completed'], cancel: false, terminate: true });
    for (const k of ['working', 'ended']) expect(kinds[k]).toMatchObject({ cancel: false, terminate: false });
  });

  it('has rows whose statuses really share the same actions', () => {
    // arrange
    const rows = actionRows();
    // act + assert
    for (const r of rows) {
      for (const s of r.statuses) {
        expect([canCancel(s), canTerminateStatus(s)]).toEqual([r.cancel, r.terminate]);
      }
    }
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

  it.each(names)('%s: the {hours} placeholder is in the lines that need it', name => {
    // arrange
    const bb = catalogs[name].landing.faq.bb;
    // act + assert
    expect(bb.q4.byStatus.completed).toContain('{hours}');
  });
});

const moneyRows = MONEY_PHASES.flatMap(p => p.rows);

describe('the money answer', () => {
  it('covers every status that has a money fact, once, in the order of the moment', () => {
    // arrange
    const statuses = moneyRows.flatMap(r => [...r.statuses]);
    // act + assert: Recovering has no money fact of its own, every other status does
    expect([...statuses].sort()).toEqual(BOOKING_STATUSES.filter(s => s !== 'Recovering').sort());
    expect(MONEY_PHASES.map(p => p.phase)).toEqual(['before', 'after', 'ended', 'check']);
    expect(new Set(statuses).size).toBe(statuses.length);
  });

  it.each(names)('%s: each row has a short result and one line, and every moment has a heading', name => {
    // arrange
    const { rows, phases } = catalogs[name].landing.faq.bb.q5;
    // act + assert
    for (const { row } of moneyRows) {
      const r = (rows as Record<string, { label: string; line: string }>)[row];
      expect(r.label.length).toBeGreaterThan(2);
      expect(r.line.length).toBeGreaterThan(5);
    }
    for (const { phase } of MONEY_PHASES) expect((phases as Record<string, string>)[phase].length).toBeGreaterThan(3);
  });
});

describe('what the money answer says', () => {
  it.each(names)('%s: rows that promise a second line have one, and no row says a hold is a refund', name => {
    // arrange
    const rows = catalogs[name].landing.faq.bb.q5.rows as Record<
      string,
      { label: string; line: string; line2?: string }
    >;
    // act + assert
    for (const { row, second } of moneyRows) {
      expect(Boolean(rows[row].line2), `${name} ${row}`).toBe(second);
    }
    // a released hold (Cancelled, Refunded, Duplicate share one row) is "not charged", never "refund" wording
    const ended = moneyRows.find(r => r.row === 'ended')!;
    expect(ended.statuses).toEqual(['Cancelled', 'Refunded', 'Duplicate']);
    expect(rows.ended.label).toBe(rows.Pending.label);
  });

  it.each(names)('%s: the 2-hour cutoff is in the lead, the Completed row and the Terminate word', name => {
    // arrange
    const bb = catalogs[name].landing.faq.bb;
    // act + assert
    expect(bb.q4.lead).toContain('{hours}');
    expect((bb.q5.rows.Completed as { line2: string }).line2).toContain('{hours}');
    expect(bb.words.items.terminate.line).toContain('{hours}');
    expect(bb.statuses.status.Terminated).toContain('{hours}');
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
    '%s: Terminated and the refund detail name the original card, the sharing lead never narrows the table',
    name => {
      // arrange
      const bb = catalogs[name].landing.faq.bb as unknown as {
        q5: { rows: { Terminated: { line: string } }; good: { g4: string } };
        q7: { lead: string };
      };
      // act + assert: "original card" (en) / "kad asal" (ms) / "原银行卡" (zh) or the card you paid with
      const original = /original card|kad asal|原银行卡|card you paid with|kad yang anda gunakan|您付款所用的/;
      expect(bb.q5.rows.Terminated.line).toMatch(/original card|kad asal|原银行卡/);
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
