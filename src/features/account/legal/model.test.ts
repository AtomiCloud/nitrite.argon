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
    '%s: names KTMB, Airwallex, AWS, Google and Cloudflare, and says nothing is sold',
    locale => {
      // Arrange
      const items = [1, 2, 3, 4, 5].map(n => privacy(locale)[`sharingItem${n}`]);
      // Act
      const named = ['KTMB', 'Airwallex', 'AWS', 'Google', 'Cloudflare'].map((p, i) => items[i].includes(p));
      // Assert
      expect(named).toEqual([true, true, true, true, true]);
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
