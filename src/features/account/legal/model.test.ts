import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { LEGAL_DOCS, LEGAL_DOCS_CARD_ONLY, keysOf, legalDocs, type LegalDocName } from './model';

type Legal = Record<LegalDocName, Record<string, string>>;
const catalogs: Record<string, Legal> = {
  en: en.legal as unknown as Legal,
  ms: ms.legal as unknown as Legal,
  zh: zh.legal as unknown as Legal,
};

const variants = { 'wallet copy': LEGAL_DOCS, 'card-only copy': LEGAL_DOCS_CARD_ONLY };

describe.each(Object.keys(variants))('legal (%s)', variant => {
  const docs = variants[variant as keyof typeof variants];

  describe.each(Object.keys(docs) as LegalDocName[])('%s', doc => {
    const keys = keysOf(docs[doc]);

    it('uses each catalog key at most once', () => {
      // Arrange: `keys` is this document's clause list, built once for the block
      // Act
      const duplicates = keys.filter((k, i) => keys.indexOf(k) !== i);
      // Assert
      expect(duplicates).toEqual([]);
    });

    it.each(Object.keys(catalogs))('every key exists in %s', locale => {
      // Arrange: the table row is the arrangement
      // Act
      const notStrings = keys.filter(k => typeof catalogs[locale][doc][k] !== 'string');
      // Assert
      expect(notStrings).toEqual([]);
    });
  });
});

describe.each(Object.keys(LEGAL_DOCS) as LegalDocName[])('legal/%s', doc => {
  it('renders every clause the catalog has (no copy left behind) in one variant or the other', () => {
    // Arrange
    // title/dates are rendered by the page shell, not as clauses
    const shell = new Set(['heading', 'effectiveDate', 'lastUpdated']);
    const used = new Set([...keysOf(LEGAL_DOCS[doc]), ...keysOf(LEGAL_DOCS_CARD_ONLY[doc])]);
    // Act
    const left = Object.keys(catalogs.en[doc]).filter(k => !shell.has(k) && !used.has(k));
    // Assert
    expect(left).toEqual([]);
  });

  it('has the same catalog keys in en, ms and zh', () => {
    // Arrange / Act
    const en = Object.keys(catalogs.en[doc]).sort();
    // Assert
    expect(Object.keys(catalogs.ms[doc]).sort()).toEqual(en);
    expect(Object.keys(catalogs.zh[doc]).sort()).toEqual(en);
  });
});

// A customer must never be told to deposit or withdraw wallet funds, or to expect wallet credit, once the wallet is off.
const WALLET_WORDS: Record<string, RegExp> = {
  en: /wallet|balance|withdraw|deposit|top.?up|credits?\b/i,
  ms: /dompet|pengeluaran|keluarkan|mengeluarkan|deposit|tambah nilai|kredit|dikreditkan/i,
  zh: /钱包|提现|提取|充值|存款|额度|记入/,
};

describe.each(['terms', 'policy'] as const)('card-only %s', doc => {
  it.each(Object.keys(catalogs))('says nothing about a wallet, deposit or withdrawal in %s', locale => {
    // Arrange
    const text = keysOf(LEGAL_DOCS_CARD_ONLY[doc])
      .map(k => catalogs[locale][doc][k])
      .join('\n');
    // Act
    const hit = text.match(WALLET_WORDS[locale]);
    // Assert
    expect(hit?.[0]).toBeUndefined();
  });

  it('keeps the wallet copy out of the card-only layout but in the wallet layout', () => {
    // Arrange / Act
    const wallet = keysOf(LEGAL_DOCS[doc]);
    const card = keysOf(legalDocs(true)[doc]);
    // Assert: the two layouts differ, so flipping the flag really swaps the copy
    expect(card).not.toEqual(wallet);
    expect(card.filter(k => k.endsWith('CardOnly')).length).toBeGreaterThan(0);
    expect(wallet.filter(k => k.endsWith('CardOnly'))).toEqual([]);
  });
});

describe('card-only terms hold the refund rules (owner direction)', () => {
  const cardTerms = (locale: string) =>
    keysOf(LEGAL_DOCS_CARD_ONLY.terms)
      .map(k => catalogs[locale].terms[k])
      .join('\n');

  it.each(Object.keys(catalogs))('has no placeholder left in the card-only terms in %s', locale => {
    // Arrange
    const keys = keysOf(LEGAL_DOCS_CARD_ONLY.terms);
    // Act
    const text = keys.map(k => catalogs[locale].terms[k]).join('\n');
    // Assert
    expect(keys.filter(k => /placeholder/i.test(k))).toEqual([]);
    expect(text).not.toMatch(/placeholder|pemegang tempat|占位|\[|【/i);
  });

  it.each(Object.keys(catalogs))('mentions PayNow only in the one refund fallback in %s', locale => {
    // Arrange
    const withPayNow = keysOf(LEGAL_DOCS_CARD_ONLY.terms).filter(k => /paynow/i.test(catalogs[locale].terms[k]));
    // Assert: the terms carry it once; the policy defers to the terms and never repeats it
    expect(withPayNow).toEqual(['feesRefundFallbackCardOnly']);
    const policy = keysOf(LEGAL_DOCS_CARD_ONLY.policy).map(k => catalogs[locale].policy[k]);
    expect(policy.join('\n')).not.toMatch(/paynow/i);
  });

  it('keeps the wallet fair-use wording out of card-only and the card wording out of wallet', () => {
    expect(keysOf(LEGAL_DOCS_CARD_ONLY.terms)).toContain('fairUseConsequence3CardOnly');
    expect(keysOf(LEGAL_DOCS_CARD_ONLY.terms)).not.toContain('fairUseConsequence3');
    expect(keysOf(LEGAL_DOCS.terms)).toContain('fairUseConsequence3');
  });
});

describe('legal/privacy: who we share data with', () => {
  const privacy = (locale: string) => catalogs[locale].privacy;

  it('has a sharing section and a staff-access section, in that order, before withdrawing consent', () => {
    // Arrange
    const ids = LEGAL_DOCS.privacy.map(s => s.id);
    // Act
    const at = (id: string) => ids.indexOf(id);
    // Assert
    expect(at('sharing')).toBeGreaterThan(at('collection'));
    expect(at('safeguards')).toBe(at('sharing') + 1);
    expect(at('withdrawing')).toBe(at('safeguards') + 1);
  });

  it.each(Object.keys(catalogs))(
    '%s: names KTMB, Airwallex, AWS, Google Fonts, Google sign-in, Cloudflare, Lark and opt-in partners, and says nothing is sold',
    locale => {
      // Arrange
      const parties = ['KTMB', 'Airwallex', 'AWS', 'Google Fonts', 'Google', 'Cloudflare', 'Lark'];
      const items = parties.map((_, i) => privacy(locale)[`sharingItem${i + 1}`]);
      // Act
      const named = parties.map((p, i) => items[i].includes(p));
      // Assert: the 8th item is the conditional, opt-in partner line
      expect(named).toEqual(parties.map(() => true));
      expect(privacy(locale).sharingItem8).toMatch(/Partners|Rakan kongsi|合作伙伴/);
      expect(privacy(locale).sharingItem9).toBeUndefined();
      expect(privacy(locale).sharingNotSold.length).toBeGreaterThan(20);
    },
  );

  it('the staff-access rule is the approved wording, and says every access is logged', () => {
    // Arrange
    const staff = privacy('en').staffBody;
    // Act + Assert
    expect(staff).toBe(
      'Staff see masked details by default. Full details open only when you ask us for help (we check your username), or when staff need them to complete your booking or a payout. Every access is logged.',
    );
  });

  it.each([
    ['ms', 'nama pengguna', 'direkodkan'],
    ['zh', '用户名', '记录'],
  ])('%s: the staff-access rule mentions the username check and the access log', (locale, username, logged) => {
    // Arrange
    const staff = privacy(locale).staffBody;
    // Act + Assert
    expect(staff).toContain(username);
    expect(staff).toContain(logged);
  });
});

// Owner rulings 2026-12-18 (data-sharing audit): the policy says only what is true.
describe('legal/privacy and terms match what the service really does', () => {
  const privacy = (locale: string) => catalogs[locale].privacy;
  const terms = (locale: string) => catalogs[locale].terms;
  const WORDS: Record<string, Record<string, RegExp | string[]>> = {
    en: {
      oldDisclosure: /may be disclosed to and used by such third parties|goods and services/i,
      optIn: ['Cleon', 'only if you choose to join', 'which partner runs it'],
      gender: ['gender'],
      neverCollected: /nationality|date of birth|marital|photograph|bank account|debit card number|credit card number/i,
      boilerplate: /antivirus|privacy filter/i,
      retention: ['sign-in account', '5 years', '30 days'],
    },
    ms: {
      oldDisclosure: /didedahkan kepada dan digunakan oleh pihak ketiga|barangan dan perkhidmatan/i,
      optIn: ['Cleon', 'hanya jika anda memilih untuk menyertainya', 'rakan kongsi mana'],
      gender: ['jantina'],
      neverCollected: /kewarganegaraan|tarikh lahir|perkahwinan|foto|akaun bank|nombor kad (kredit|debit)/i,
      boilerplate: /antivirus|penapis privasi/i,
      retention: ['akaun log masuk', '5 tahun', '30 hari'],
    },
    zh: {
      oldDisclosure: /披露给这些第三方并由其使用|商品和服务/,
      optIn: ['Cleon', '只有在您选择参加时', '由哪个合作伙伴举办'],
      gender: ['性别'],
      neverCollected: /国籍|出生日期|婚姻|照片|银行账户|信用卡号|借记卡号/,
      boilerplate: /防病毒|隐私过滤/,
      retention: ['登录账户', '5 年', '30 天'],
    },
  };

  it.each(Object.keys(catalogs))(
    '%s: the terms share data with contest/promotion partners only on opt-in, never via a marketplace',
    locale => {
      // Arrange
      const body = terms(locale).registrationBody2;
      // Act + Assert
      expect(body).not.toMatch(WORDS[locale].oldDisclosure as RegExp);
      for (const w of WORDS[locale].optIn as string[]) expect(body).toContain(w);
      expect(body).toMatch(/Google/);
    },
  );

  it('en: the partner clause is the approved wording', () => {
    expect(terms('en').registrationBody2).toContain(
      'We may run contests, promotions or offers with partners (for example Cleon). Before you join one, we will tell you which partner runs it and what information they receive, and we share it only if you choose to join.',
    );
    expect(privacy('en').sharingItem8).toBe(
      'Partners running a contest, promotion or offer you choose to join: only what we told you when you joined.',
    );
  });

  it('en: the transfers clause is the approved wording', () => {
    expect(privacy('en').transfersItem).toBe(
      "Our database and backups are stored in Singapore (AWS). Some providers handle your data outside Singapore, only to run the service: Airwallex (card payments; it may store data in Singapore, the Netherlands, Japan, Malaysia, Mexico, the UAE and the US), Google (fonts on the sign-in page; your IP address and browser type) and Lark (emails you send us). KTMB, a Malaysian company, receives each passenger's full name, gender, passport number and passport expiry so that we can buy the ticket.",
    );
  });

  it.each(Object.keys(catalogs))(
    '%s: transfers and sharing agree on who gets data abroad, and KTMB gets gender',
    locale => {
      // Arrange
      const transfers = privacy(locale).transfersItem;
      const ktmb = privacy(locale).sharingItem1;
      // Act + Assert
      for (const p of ['AWS', 'Airwallex', 'Google', 'Lark', 'KTMB']) expect(transfers).toContain(p);
      for (const w of WORDS[locale].gender as string[]) {
        expect(transfers).toContain(w);
        expect(ktmb).toContain(w);
      }
      expect(privacy(locale).sharingItem2).toMatch(/PayNow/);
      expect(privacy(locale).sharingItem2).toMatch(/4/);
    },
  );

  it.each(Object.keys(catalogs))('%s: the examples list only data we really collect', locale => {
    // Arrange
    const examples = privacy(locale).examplesItem;
    // Act + Assert
    expect(examples).not.toMatch(WORDS[locale].neverCollected as RegExp);
    expect(examples).toMatch(/PayNow/);
    expect(examples).toMatch(/IP/);
  });

  it.each(Object.keys(catalogs))('%s: protection claims only measures we really have', locale => {
    expect(privacy(locale).protectionItem1).not.toMatch(WORDS[locale].boilerplate as RegExp);
  });

  it.each(Object.keys(catalogs))(
    '%s: deleting an account deletes the sign-in account; records 5 years; backups 30 days',
    locale => {
      // Arrange
      const retention = privacy(locale).retentionItem2;
      // Act + Assert
      for (const w of WORDS[locale].retention as string[]) expect(retention).toContain(w);
      expect(retention).not.toMatch(
        /once any payments are settled|selepas sebarang pembayaran diselesaikan|待所有付款结清后/,
      );
    },
  );

  it('en: the retention promise is the approved wording', () => {
    expect(privacy('en').retentionItem2).toContain(
      'When you delete your account, we delete your personal details, including your sign-in account. We keep payment and transaction records (amounts and dates, without your name or passport) for 5 years, as Singapore law requires. Backups are cleared within 30 days.',
    );
  });

  it('every language shows the same effective and last-updated date', () => {
    // Arrange
    const date = (locale: string, k: 'effectiveDate' | 'lastUpdated') =>
      privacy(locale)[k].match(/\d{2}\/\d{2}\/\d{4}/)?.[0];
    // Act + Assert
    for (const locale of Object.keys(catalogs)) {
      expect(date(locale, 'effectiveDate')).toBe('18/12/2026');
      expect(date(locale, 'lastUpdated')).toBe('18/12/2026');
    }
  });
});

// Every ruled clause must SAY the approved facts in every language (not only avoid the old ones).
describe('legal/privacy: each ruled clause carries the approved facts in every language', () => {
  const privacy = (locale: string) => catalogs[locale].privacy;
  const terms = (locale: string) => catalogs[locale].terms;
  type Need = Record<string, string[]>;
  const NEEDS: Record<string, Need> = {
    en: {
      purposeI: ['Who we share your data with', 'only for the reason given there', 'where the law requires'],
      disclosureB: ['Who we share your data with', 'only for the reason given there'],
      purposesContinueItem: ['subject to the "Retention of personal data" section'],
      retentionItem2: ['sign-in account', 'without your name or passport', '5 years', '30 days'],
      transfersItem: [
        'Singapore (AWS)',
        'Airwallex',
        'the Netherlands',
        'Japan',
        'Malaysia',
        'Mexico',
        'the UAE',
        'the US',
        'Google',
        'IP address',
        'browser type',
        'Lark',
        'KTMB',
        'full name',
        'gender',
        'passport number',
        'passport expiry',
      ],
      examplesItem: [
        'examples of personal data which we may collect from you include',
        'full name',
        'gender',
        'passport number',
        'passport expiry date',
        'email address (if you give one)',
        'username',
        'card brand',
        'last 4 digits',
        'PayNow mobile number',
        'IP address',
        'browser data',
        'marketing choice',
      ],
      protectionItem1: ['encrypt stored data', 'masked', 'logged'],
      sharingItem1: ['KTMB', 'full name', 'gender', 'passport number', 'passport expiry date'],
      sharingItem2: [
        'Airwallex',
        "Airwallex's own page",
        'brand',
        'last 4 digits',
        'PayNow mobile number',
        'payout',
        'outside Singapore',
      ],
      sharingItem4: ['Google Fonts', 'IP address', 'browser type', 'sign-in page'],
      sharingItem5: ['Google', 'only if you choose'],
      sharingItem7: ['Lark', 'emails you send us'],
      sharingItem8: ['Partners', 'contest, promotion or offer', 'choose to join', 'only what we told you'],
      registrationBody2: [
        'Cleon',
        'which partner runs it',
        'what information they receive',
        'only if you choose to join',
      ],
    },
    ms: {
      purposeI: [
        'Dengan siapa kami berkongsi data anda',
        'hanya atas sebab yang dinyatakan di situ',
        'apabila dikehendaki oleh undang-undang',
      ],
      disclosureB: ['Dengan siapa kami berkongsi data anda', 'hanya atas sebab yang dinyatakan di situ'],
      purposesContinueItem: ['tertakluk kepada bahagian "Penyimpanan data peribadi"'],
      retentionItem2: ['akaun log masuk', 'tanpa nama atau pasport anda', '5 tahun', '30 hari'],
      transfersItem: [
        'Singapura (AWS)',
        'Airwallex',
        'Belanda',
        'Jepun',
        'Malaysia',
        'Mexico',
        'UAE',
        'Amerika Syarikat',
        'Google',
        'alamat IP',
        'jenis pelayar',
        'Lark',
        'KTMB',
        'nama penuh',
        'jantina',
        'nombor pasport',
        'tarikh luput pasport',
      ],
      examplesItem: [
        'contoh data peribadi yang mungkin kami kumpul daripada anda termasuk',
        'nama penuh',
        'jantina',
        'nombor pasport',
        'tarikh luput pasport',
        'alamat e-mel anda (jika anda memberikannya)',
        'nama pengguna',
        'jenama kad',
        '4 digit terakhir',
        'PayNow',
        'alamat IP',
        'data pelayar',
        'pilihan pemasaran',
      ],
      protectionItem1: ['menyulitkan data yang disimpan', 'disamarkan', 'direkodkan'],
      sharingItem1: ['KTMB', 'nama penuh', 'jantina', 'nombor pasport', 'tarikh luput pasport'],
      sharingItem2: [
        'Airwallex',
        'halaman Airwallex sendiri',
        'jenama kad',
        '4 digit terakhir',
        'PayNow',
        'pembayaran keluar',
        'di luar Singapura',
      ],
      sharingItem4: ['Google Fonts', 'alamat IP', 'jenis pelayar', 'halaman log masuk'],
      sharingItem5: ['Google', 'hanya jika anda memilih'],
      sharingItem7: ['Lark', 'e-mel yang anda hantar kepada kami'],
      sharingItem8: [
        'Rakan kongsi',
        'peraduan, promosi atau tawaran',
        'pilih untuk sertai',
        'hanya maklumat yang kami beritahu',
      ],
      registrationBody2: [
        'Cleon',
        'rakan kongsi mana yang menjalankannya',
        'maklumat apa yang mereka terima',
        'hanya jika anda memilih untuk menyertainya',
      ],
    },
    zh: {
      purposeI: ['我们与谁分享您的数据', '仅限其中所述原因', '在法律要求时'],
      disclosureB: ['我们与谁分享您的数据', '仅限其中所述原因'],
      purposesContinueItem: ['但须遵守下文“个人数据的保留”一节'],
      retentionItem2: ['登录账户', '不含您的姓名或护照资料', '5 年', '30 天'],
      transfersItem: [
        '新加坡（AWS）',
        'Airwallex',
        '荷兰',
        '日本',
        '马来西亚',
        '墨西哥',
        '阿联酋',
        '美国',
        'Google',
        'IP 地址',
        '浏览器类型',
        'Lark',
        'KTMB',
        '全名',
        '性别',
        '护照号码',
        '护照到期日',
      ],
      examplesItem: [
        '个人数据示例包括',
        '全名',
        '性别',
        '护照号码',
        '护照到期日',
        '您的电子邮件地址（如您提供）',
        '用户名',
        '银行卡品牌',
        '末 4 位',
        'PayNow',
        'IP 地址',
        '浏览器数据',
        '营销偏好',
      ],
      protectionItem1: ['静态加密', '遮盖', '记录'],
      sharingItem1: ['KTMB', '全名', '性别', '护照号码', '护照到期日'],
      sharingItem2: ['Airwallex', 'Airwallex 自己的页面', '卡品牌', '末 4 位', 'PayNow', '付款', '新加坡境外'],
      sharingItem4: ['Google Fonts', 'IP 地址', '浏览器类型', '登录页面'],
      sharingItem5: ['Google', '仅当您选择'],
      sharingItem7: ['Lark', '您发给我们的电子邮件'],
      sharingItem8: ['合作伙伴', '竞赛、促销或优惠活动', '选择参加', '仅限您参加时我们告知您的信息'],
      registrationBody2: ['Cleon', '由哪个合作伙伴举办', '他们会收到哪些信息', '只有在您选择参加时'],
    },
  };

  it.each(Object.keys(NEEDS))('%s: every ruled clause names every approved fact', locale => {
    // Arrange
    const text = (k: string) => (k === 'registrationBody2' ? terms(locale)[k] : privacy(locale)[k]);
    // Act
    const missing = Object.entries(NEEDS[locale]).flatMap(([k, words]) =>
      words.filter(w => !text(k).includes(w)).map(w => `${k}: ${w}`),
    );
    // Assert
    expect(missing).toEqual([]);
  });

  it.each([
    ['en', ['payouts'], ['including your sign-in account']],
    ['ms', ['bayaran keluar'], ['termasuk akaun log masuk anda']],
    ['zh', ['付款'], ['包括您的登录账户']],
  ])(
    '%s: the FAQ list and deletion line match the policy (Airwallex payouts, sign-in account deleted)',
    (locale, why, tile5) => {
      // Arrange
      const q7 = ({ en, ms, zh } as Record<string, typeof en>)[locale].landing.faq.bb.q7;
      // Act + Assert
      for (const w of why) expect(q7.who.parties.airwallex.why).toContain(w);
      for (const w of tile5) expect(q7.tile5).toContain(w);
    },
  );
});

// Owner ruling 2026-12-18: the old site's COVID-19 / vaccination clauses are obsolete for SnatcherSeal.
describe('legal/terms: no COVID-19, vaccination or health-declaration clauses', () => {
  const HEALTH: Record<string, RegExp> = {
    en: /covid|vaccin|health declaration|declarations/i,
    ms: /covid|vaksin|perisytiharan kesihatan|perisytiharan/i,
    zh: /新冠|疫苗|健康申报|申报/,
  };

  it.each(Object.keys(catalogs))('%s: neither the layout nor the catalog carries them', locale => {
    // Arrange
    const terms = catalogs[locale].terms;
    const shown = [...new Set([...keysOf(LEGAL_DOCS.terms), ...keysOf(LEGAL_DOCS_CARD_ONLY.terms)])];
    // Act
    const keys = Object.keys(terms).filter(k => /covid|vaccination|clause1/i.test(k));
    const text = shown.map(k => terms[k]).join('\n');
    // Assert
    expect(keys).toEqual([]);
    expect(text.match(HEALTH[locale])?.[0]).toBeUndefined();
    expect(LEGAL_DOCS.terms.map(s => s.id)).not.toContain('covid');
    expect(LEGAL_DOCS.terms.map(s => s.id)).not.toContain('vaccination');
  });
});
