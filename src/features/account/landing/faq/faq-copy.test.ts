import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { EXAMPLE_DEPARTURE_MIN, GATE_CLOSE_MIN, JOURNEY_MIN, QUEUE_LEAD_MIN } from './ride-model';

const catalogs = { en, ms, zh } as const;
const names = ['en', 'ms', 'zh'] as const;

type Tree = { [k: string]: string | Tree };
const flatten = (node: Tree, prefix = ''): [string, string][] =>
  Object.entries(node).flatMap(([k, v]) =>
    typeof v === 'string' ? [[`${prefix}${k}`, v]] : flatten(v, `${prefix}${k}.`),
  );
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

describe('FAQ copy vs the numbers the diagrams are drawn from', () => {
  it.each(names)('%s: the gate-closing labels still say 20 and 10 minutes', name => {
    // arrange
    const ktmb = catalogs[name].landing.faq.ktmb;
    // act
    const [twenty, ten] = [ktmb.twentyMinutes, ktmb.tenMinutes];
    // assert
    expect(twenty).toContain(String(GATE_CLOSE_MIN.sgToJb));
    expect(ten).toContain(String(GATE_CLOSE_MIN.jbToSg));
  });

  it.each(names)('%s: the worked example still says 30 and 20 minutes', name => {
    // arrange
    const detail = catalogs[name].landing.faq.ktmb.q1.detail;
    const p2 = `${detail.d2} ${detail.d3}`;
    // act
    const found = [QUEUE_LEAD_MIN, GATE_CLOSE_MIN.sgToJb].map(n => p2.includes(String(n)));
    // assert
    expect(found).toEqual([true, true]);
  });

  it.each(names)('%s: the why-train answer still says a %i-minute journey', name => {
    // arrange
    const answer = Object.values(catalogs[name].landing.faq.ktmb.q4.detail).join(' ');
    // act
    const says = answer.includes(String(JOURNEY_MIN));
    // assert
    expect(says).toBe(true);
  });

  it('the worked example is the 9.45 train', () => {
    // arrange
    const stated = `${Math.floor(EXAMPLE_DEPARTURE_MIN / 60)}.${EXAMPLE_DEPARTURE_MIN % 60}`;
    // act
    const p1 = en.landing.faq.ktmb.q1.detail.d1;
    // assert
    expect(p1).toContain(stated);
  });

  it.each(names)('%s: the leads take their numbers from the model (placeholders, not typed digits)', name => {
    // arrange
    const ktmb = catalogs[name].landing.faq.ktmb;
    // act
    const used = {
      q1: placeholders(ktmb.q1.lead),
      q3: placeholders(ktmb.q3.lead),
      q2: placeholders(ktmb.q2.lead),
    };
    // assert
    expect(used).toEqual({ q1: ['jb', 'sg'], q3: ['jb', 'sg'], q2: ['jb', 'sg'] });
  });
});

describe('FAQ copy across languages', () => {
  it.each(['ms', 'zh'] as const)('%s has every FAQ key English has, with the same placeholders', name => {
    // arrange
    const base = new Map(flatten(en.landing.faq as Tree));
    const other = new Map(flatten(catalogs[name].landing.faq as Tree));
    // act
    const missing = [...base.keys()].filter(k => !other.has(k));
    const extra = [...other.keys()].filter(k => !base.has(k));
    const mismatched = [...base.keys()].filter(
      k => other.has(k) && placeholders(base.get(k)!).join() !== placeholders(other.get(k)!).join(),
    );
    // assert
    expect({ missing, extra, mismatched }).toEqual({ missing: [], extra: [], mismatched: [] });
  });

  it.each(['ms', 'zh'] as const)('%s: new FAQ copy is not left in English', name => {
    // arrange
    const english = new Map(flatten(en.landing.faq as Tree));
    const translated = flatten(catalogs[name].landing.faq as Tree);
    const newKeys = /(^moreDetail$|\.lead$|\.flow\.|\.timeline\.|\.table\.|\.glossary\.|\.q[45]\.(rows|detail)\.)/;
    // brand names (KTMB, Airwallex …) and the word 'Status' are the same in every language
    const sameEverywhere = /(\.parties\.\w+\.name$|\.corner$|\.statusCorner$)/;
    // act
    const leaked = translated
      .filter(([k, v]) => newKeys.test(k) && !sameEverywhere.test(k) && /\p{L}/u.test(v) && v === english.get(k))
      .map(([k]) => k);
    // assert
    expect(leaked).toEqual([]);
  });
});

describe('FAQ leads keep the scope of the original answers', () => {
  it.each(names)(
    '%s: the ride lead gives BOTH direction cutoffs, and the 30-minute queue tip stays advice in the timeline',
    name => {
      // arrange
      const q1 = catalogs[name].landing.faq.ktmb.q1;
      // act
      const leadSlots = placeholders(q1.lead);
      const tip = placeholders(q1.timeline.queueBody);
      // assert
      expect(leadSlots).toEqual(['jb', 'sg']);
      expect(q1.lead).not.toMatch(/\{queue\}/);
      expect(tip).toEqual(['n']);
    },
  );

  it.each(names)('%s: the privacy answer names who gets data and never claims nothing is shared', name => {
    // arrange
    const q7 = catalogs[name].landing.faq.bb.q7;
    // act
    const parties = q7.table.parties;
    const claims = [q7.lead, q7.tile2, ...Object.values(q7.detail)].join(' ');
    // assert: KTMB, Airwallex, AWS, Google and Cloudflare are all named, and the old false claim is gone
    expect(Object.values(parties).map(p => p.name)).toEqual(['KTMB', 'Airwallex', 'AWS', 'Google', 'Cloudflare']);
    // the lead and the table carry the facts; the bullets say sharing is limited and never a sale
    expect(q7.table.parties.google.what).toContain('Google');
    expect(q7.detail.d3).toContain('Cloudflare');
    expect(q7.detail.d3).toContain('Google');
    expect(claims).not.toMatch(/No data is shared|Tiada data dikongsi|不与(任何)?外部方共享/);
  });

  it.each(names)(
    '%s: the why-train lead is the train benefit, and the 4-hour delay stays tied to other modes below it',
    name => {
      // arrange
      const q4 = catalogs[name].landing.faq.ktmb.q4;
      // act
      const lead = q4.lead;
      const other = q4.table.customsOther;
      const detail = q4.detail.d2;
      // assert
      expect(lead.length).toBeLessThan(70);
      expect(lead).not.toContain('4');
      expect(other).toContain('4');
      expect(detail).toContain('4');
    },
  );

  it.each(names)('%s: the booking-purpose and consent qualifiers survive in the PDPA line', name => {
    // arrange
    const safe = catalogs[name].landing.faq.bb.q2.safeShort;
    // act
    // assert
    expect(safe).toContain('PDPA');
    expect(catalogs[name].landing.faq.bb.q2.safeKeep.length).toBeGreaterThan(15); // the booking-fulfilment purpose
    expect(catalogs[name].landing.faq.bb.q2.safeMarketing.length).toBeGreaterThan(10); // the consent condition
  });
});
