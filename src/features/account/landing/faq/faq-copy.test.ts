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
  it.each(names)('%s: the timeline and the 30-minute badge take their numbers from the model', name => {
    // arrange
    const ktmb = catalogs[name].landing.faq.ktmb;
    // act
    const used = [ktmb.q1.timeline.queueBody, ktmb.q1.timeline.gatesBody, ktmb.journeyMinutes, ktmb.q4.quick].map(
      placeholders,
    );
    // assert: the numbers (30, 20, 30) are never typed into the copy
    expect(used.slice(0, 3)).toEqual([['n'], ['n'], ['n']]);
    expect([QUEUE_LEAD_MIN, GATE_CLOSE_MIN.sgToJb, JOURNEY_MIN]).toEqual([30, 20, 30]);
  });

  it('the worked example is the 9.45 train', () => {
    // arrange
    const stated = `${Math.floor(EXAMPLE_DEPARTURE_MIN / 60)}.${EXAMPLE_DEPARTURE_MIN % 60}`;
    // act
    const label = en.landing.faq.ktmb.q1.timeline.label;
    // assert
    expect(label).toContain(stated);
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
    const newKeys =
      /(\.lead$|^groups\.|\.flow\.|\.timeline\.|\.statuses\.|\.words\.|\.byStatus\.|\.phases\.|\.good|\.q5\.(rows|title)|\.compare\.|\.who\.|\.staff|\.promisesLabel$)/;
    // brand names (KTMB, Airwallex …) and the word 'Status' are the same in every language
    const sameEverywhere = /(\.parties\.\w+\.name$)/;
    // act
    const leaked = translated
      .filter(([k, v]) => newKeys.test(k) && !sameEverywhere.test(k) && /\p{L}/u.test(v) && v === english.get(k))
      .map(([k]) => k);
    // assert
    expect(leaked).toEqual([]);
  });
});

/**
 * The exact phrases each language uses for the rules the old table and bullets spelled out. Whole phrases, so a flip
 * like "tidak boleh" to "boleh" or "不能" to "能" fails, not just a missing word.
 */
const PINNED = {
  en: {
    canCancel: 'You can cancel.',
    canTerminate: 'You can terminate until {hours} hours before departure.',
    neither: 'You cannot cancel or terminate',
    purpose: 'for the reason shown',
    database: 'we delete your personal details, including your sign-in account',
    paynow: 'over 180 days old), we refund by PayNow',
    trainOnly: 'train passengers only',
  },
  ms: {
    canCancel: 'Anda boleh batalkan.',
    canTerminate: 'Anda boleh tamatkan sehingga {hours} jam sebelum berlepas.',
    neither: 'Anda tidak boleh batalkan atau tamatkan',
    purpose: 'atas sebab tertera',
    database: 'kami memadam butiran peribadi anda, termasuk akaun log masuk anda',
    paynow: 'lebih 180 hari), kami pulangkan melalui PayNow',
    trainOnly: 'hanya penumpang kereta api',
  },
  zh: {
    canCancel: '可以取消。',
    canTerminate: '最迟在发车前 {hours} 小时可以终止。',
    neither: '不能取消或终止',
    purpose: '且仅限所述目的',
    database: '我们会删除您的个人资料，包括您的登录账户',
    paynow: '超过约 180 天），我们会改用 PayNow 退款',
    trainOnly: '仅限火车乘客',
  },
} as const;

describe('FAQ: the explicit rules survive the restructure, in every language', () => {
  it.each(names)(
    '%s: cancel is for Pending, terminate for Completed, every other row says you can do neither',
    name => {
      // arrange
      const b = catalogs[name].landing.faq.bb.q4.byStatus;
      const p = PINNED[name];
      // act + assert
      expect(b.pending).toContain(p.canCancel);
      expect(b.pending).not.toContain(p.neither);
      expect(b.completed).toContain(p.canTerminate);
      for (const line of [b.working, b.ended]) expect(line, name).toContain(p.neither);
    },
  );

  it.each(names)(
    '%s: privacy keeps the purpose limit and database deletion; refunds keep the 180-day PayNow rule',
    name => {
      // arrange
      const faq = catalogs[name].landing.faq;
      const p = PINNED[name];
      // act + assert
      expect(faq.bb.q7.tile2).toContain(p.purpose);
      expect(faq.bb.q7.tile5).toContain(p.database);
      expect(faq.bb.q5.good.g5).toContain(p.paynow);
      expect(faq.ktmb.q4.compare.customsTrain).toContain(p.trainOnly);
    },
  );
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
    const parties = q7.who.parties;
    const claims = [q7.lead, q7.tile1, q7.tile2, q7.tile3, q7.tile4, q7.tile5, q7.staffAsk, q7.staffWork].join(' ');
    // assert: every party in the privacy policy is named, in its order, and the old false claim is gone
    expect(Object.values(parties).map(p => p.name)).toEqual([
      'KTMB',
      'Airwallex',
      'AWS',
      'Google Fonts',
      'Google',
      'Cloudflare',
      'Lark',
      { en: 'Partners', ms: 'Rakan kongsi', zh: '合作伙伴' }[name],
    ]);
    // the who-gets-what list carries the limits: Google only for Google sign-in, Cloudflare DNS only,
    // partners only for what you join (Cleon is the example), KTMB also gets gender, Airwallex payouts too
    expect(parties.google.what).toContain('Google');
    expect(parties.cloudflare.what).toContain('DNS');
    expect(parties.partners.what).toContain('Cleon');
    expect(parties.ktmb.what).toMatch(/gender|jantina|性别/);
    expect(parties.airwallex.what).toContain('PayNow');
    expect(parties.googleFonts.what).toContain('IP');
    expect(claims).not.toMatch(
      /once payments are settled|selepas pembayaran diselesaikan|付款结清后|consensually|secara sukarela|自愿提供/,
    );
    // the "why us" safety line must not claim we only keep what you hand over (sign-in IP/browser data is kept too)
    expect(catalogs[name].landing.faq.bb.q2.safeKeep).not.toMatch(/consensually|secara sukarela|自愿提供/);
    expect(claims).not.toMatch(/No data is shared|Tiada data dikongsi|不与(任何)?外部方共享/);
  });

  it.each(names)(
    '%s: the why-train lead is the train benefit, and the 4-hour delay stays tied to other modes below it',
    name => {
      // arrange
      const q4 = catalogs[name].landing.faq.ktmb.q4;
      // act
      const lead = q4.lead;
      const other = q4.compare.customsOther;
      const train = q4.compare.customsTrain;
      // assert
      expect(lead.length).toBeLessThan(70);
      expect(lead).not.toContain('4');
      expect(other).toContain('4');
      expect(train).not.toContain('4');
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
