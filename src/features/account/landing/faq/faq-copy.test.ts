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
  it.each(names)('%s: the long gate-closing wording still says 20 and 10 minutes', name => {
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
    const p2 = catalogs[name].landing.faq.ktmb.q1.p2;
    // act
    const found = [QUEUE_LEAD_MIN, GATE_CLOSE_MIN.sgToJb].map(n => p2.includes(String(n)));
    // assert
    expect(found).toEqual([true, true]);
  });

  it.each(names)('%s: the why-train answer still says a %i-minute journey', name => {
    // arrange
    const answer = catalogs[name].landing.faq.ktmb.q4.answer;
    // act
    const says = answer.includes(String(JOURNEY_MIN));
    // assert
    expect(says).toBe(true);
  });

  it('the worked example is the 9.45 train', () => {
    // arrange
    const stated = `${Math.floor(EXAMPLE_DEPARTURE_MIN / 60)}.${EXAMPLE_DEPARTURE_MIN % 60}`;
    // act
    const p1 = en.landing.faq.ktmb.q1.p1;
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
    expect(used).toEqual({ q1: ['gates', 'queue'], q3: ['jb', 'sg'], q2: ['jb', 'sg'] });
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
    const newKeys = /(^moreDetail$|\.lead$|\.flow\.|\.toggle\.|^bb\.cancel\.|\.timeline\.|\.table\.)/;
    // act
    const leaked = translated.filter(([k, v]) => newKeys.test(k) && v === english.get(k)).map(([k]) => k);
    // assert
    expect(leaked).toEqual([]);
  });
});
