/**
 * The structure of the three legal pages. Copy lives in the shared catalog
 * (`legal.terms.*`, `legal.privacy.*`, `legal.policy.*`); this file only says
 * which key goes where, in argon's order, so every clause of the old pages is
 * still rendered. Keys are relative to the document's namespace.
 */
export type LegalDocName = 'terms' | 'privacy' | 'policy';

export type Block =
  | { t: 'p'; k: string }
  | { t: 'h3'; k: string }
  | { t: 'ul'; ks: string[] }
  /** Numbered clauses; a clause may carry sub-points (argon's nested lists). */
  | { t: 'ol'; items: { k: string; subs?: string[]; subStyle?: 'plain' }[] }
  /** Paragraph with an inline link, e.g. "… our [Privacy Policy] …". */
  | { t: 'link'; prefix: string; link: string; href: string; suffix?: string }
  | { t: 'contact' };

export interface Section {
  id: string;
  /** Catalog key of the heading; null = untitled lead-in. */
  heading: string | null;
  blocks: Block[];
}

const p = (k: string): Block => ({ t: 'p', k });
const ps = (...ks: string[]): Block[] => ks.map(p);
const ul = (prefix: string, n: number): Block => ({
  t: 'ul',
  ks: Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`),
});
const ol = (prefix: string, n: number): Block => ({
  t: 'ol',
  items: Array.from({ length: n }, (_, i) => ({ k: `${prefix}${i + 1}` })),
});
const sec = (id: string, heading: string | null, ...blocks: (Block | Block[])[]): Section => ({
  id,
  heading,
  blocks: blocks.flat(),
});

/** The Delivery clause list: card-only swaps items 1, 2 and 7 and drops item 8 (the wallet withdrawal fee). */
const deliveryList = (cardOnly: boolean): Block => ({
  t: 'ul',
  ks: cardOnly
    ? [
        'deliveryItem1CardOnly',
        'deliveryItem2CardOnly',
        'deliveryItem3',
        'deliveryItem4',
        'deliveryItem5',
        'deliveryItem6',
        'deliveryItem7CardOnly',
      ]
    : Array.from({ length: 8 }, (_, i) => `deliveryItem${i + 1}`),
});

/** Fair Use items: card-only rewords item 2 (no wallet). */
const fairUseList = (cardOnly: boolean): Block => ({
  t: 'ul',
  ks: ['fairUseItem1', cardOnly ? 'fairUseItem2CardOnly' : 'fairUseItem2', 'fairUseItem3', 'fairUseItem4'],
});

/**
 * Terms of Use. `cardOnly` swaps the clauses that describe wallet credit, withdrawals and fees for card-only
 * wording (`<key>CardOnly` in the catalog); the wallet copy stays in the catalog and renders again when a wallet
 * feature is switched back on. DRAFT card-only copy: needs owner approval before it goes live.
 */
function terms(cardOnly: boolean): Section[] {
  const c = (k: string) => (cardOnly ? `${k}CardOnly` : k);
  return [
    sec('intro', null, ps('intro1', 'intro2')),
    sec('access', 'accessHeading', p('accessBody')),
    sec('relying', 'relyingHeading', p('relyingBody')),
    sec('security', 'securityHeading', p('securityBody')),
    sec('hyperlinks', 'hyperlinksHeading', ps('hyperlinksBody1', 'hyperlinksBody2')),
    sec('restrictions', 'restrictionsHeading', ps('restrictionsBody1', 'restrictionsBody2', 'restrictionsBody3')),
    sec('third-party', 'thirdPartyHeading', p('thirdPartyBody')),
    sec('non-confidentiality', 'nonConfidentialityHeading', p('nonConfidentialityBody')),
    sec('modification', 'modificationHeading', p('modificationBody')),
    sec('privacy', 'privacyHeading', {
      t: 'link',
      prefix: 'privacyBodyPrefix',
      link: 'privacyBodyLink',
      href: '/privacy',
      suffix: '.',
    }),
    sec('registration', 'registrationHeading', ps('registrationBody1', 'registrationBody2')),
    sec('accuracy', 'accuracyHeading', ps('accuracyBody1', 'accuracyBody2')),
    sec('limitations', 'limitationsHeading', ps('limitationsBody1', c('limitationsBody2'))),
    sec(
      'fees',
      'feesHeading',
      p('feesIntro'),
      { t: 'h3', k: 'feesTicketHeading' },
      p('feesTicketBody'),
      { t: 'h3', k: 'feesPriorityHeading' },
      p('feesPriorityBody'),
      { t: 'h3', k: 'feesCancellationHeading' },
      p(c('feesCancellationBody')),
      { t: 'h3', k: 'feesTerminationHeading' },
      p(c('feesTerminationBody')),
      { t: 'h3', k: c('feesWithdrawalHeading') },
      ps(
        ...(cardOnly
          ? ['feesWithdrawalBody1CardOnly', 'feesWithdrawalBody2CardOnly', 'feesRefundFallbackCardOnly']
          : ['feesWithdrawalBody1', 'feesWithdrawalBody2']),
      ),
    ),
    sec(
      'responsibilities',
      'responsibilitiesHeading',
      ps('responsibilitiesBody1', 'responsibilitiesBody2', 'responsibilitiesBody3'),
    ),
    sec(
      'covid',
      'covidHeading',
      p('covidIntro'),
      ul('covidItem', 5),
      { t: 'h3', k: 'clause1Heading' },
      p('clause1Body'),
    ),
    sec(
      'vaccination',
      'vaccinationHeading',
      p('vaccinationIntro'),
      ul('vaccinationItem', 5),
      ps('vaccinationBody1', 'vaccinationBody2'),
      {
        t: 'link',
        prefix: 'vaccinationConsentPrefix',
        link: 'vaccinationConsentLink',
        href: '/privacy',
        suffix: 'vaccinationConsentSuffix',
      },
      ps('vaccinationBody3', 'vaccinationBody4', 'vaccinationBody5', 'vaccinationBody6', 'vaccinationBody7'),
    ),
    sec('delivery', 'deliveryHeading', p('deliveryIntro'), deliveryList(cardOnly)),
    sec(
      'fair-use',
      'fairUseHeading',
      p('fairUseIntro'),
      fairUseList(cardOnly),
      p('fairUseConsequencesIntro'),
      cardOnly
        ? {
            t: 'ul',
            ks: ['fairUseConsequence1', 'fairUseConsequence2', 'fairUseConsequence3CardOnly', 'fairUseConsequence4'],
          }
        : ul('fairUseConsequence', 4),
      p('fairUseReserve'),
    ),
    sec('interests', 'interestsHeading', p('interestsIntro'), ul('interestsItem', 7)),
  ];
}

const letters = 'ABCDEFGHIJ'.split('');

export const PRIVACY: Section[] = [
  sec('notice', 'noticeHeading', p('noticeBody')),
  sec('personal-data', 'personalDataHeading', {
    t: 'ol',
    items: [
      { k: 'definitionsIntro', subs: ['definitionCustomer', 'definitionPersonalData'] },
      { k: 'examplesItem' },
      { k: 'otherTermsItem' },
    ],
  }),
  sec('collection', 'collectionHeading', {
    t: 'ol',
    items: [
      { k: 'collectionConsentItem' },
      { k: 'purposesIntro', subs: letters.map(l => `purpose${l}`), subStyle: 'plain' },
      { k: 'disclosureIntro', subs: ['disclosureA', 'disclosureB'] },
      { k: 'purposesContinueItem' },
    ],
  }),
  sec('sharing', 'sharingHeading', p('sharingIntro'), ul('sharingItem', 5), p('sharingNotSold')),
  sec('safeguards', 'safeguardHeading', ps('encryptionBody', 'staffBody')),
  sec('withdrawing', 'withdrawingHeading', ol('withdrawingItem', 4)),
  sec('access', 'accessHeading', ol('accessItem', 3)),
  sec('protection', 'protectionHeading', ol('protectionItem', 2)),
  sec('accuracy', 'accuracyHeading', { t: 'ol', items: [{ k: 'accuracyItem' }] }),
  sec('retention', 'retentionHeading', ol('retentionItem', 2)),
  sec('transfers', 'transfersHeading', { t: 'ol', items: [{ k: 'transfersItem' }] }),
  sec('dpo', 'dpoHeading', { t: 'ol', items: [{ k: 'dpoItem' }] }, { t: 'contact' }),
  sec('effect', 'effectHeading', ol('effectItem', 2)),
];

/** Delivery, Cancellation & Refund Policy; same card-only switch as {@link terms}. */
function policy(cardOnly: boolean): Section[] {
  const c = (k: string) => (cardOnly ? `${k}CardOnly` : k);
  return [
    sec('ticket-refunds', 'ticketRefundsHeading', { t: 'ul', ks: [c('ticketRefundsItem1'), c('ticketRefundsItem2')] }),
    sec('cancellations', 'cancellationsHeading', p('cancellationsBody')),
    cardOnly
      ? sec(
          'card-refunds',
          'cardRefundsHeadingCardOnly',
          {
            t: 'link',
            prefix: 'cardRefundsBody1CardOnly',
            link: 'cardRefundsLinkCardOnly',
            href: '/terms',
            suffix: '.',
          },
          p('cardRefundsBody2CardOnly'),
        )
      : sec('wallet-withdrawal', 'walletWithdrawalHeading', ps('walletWithdrawalBody1', 'walletWithdrawalBody2')),
    sec('booking-process', 'bookingProcessHeading', {
      t: 'ol',
      items: [1, 2, 3, 4, 5, 6].map(n => ({
        k: n === 1 || n === 6 ? c(`bookingProcessStep${n}`) : `bookingProcessStep${n}`,
      })),
    }),
  ];
}

/** The three documents. `cardOnly` (every wallet flag off) renders the card-only terms and policy; privacy is unchanged. */
export function legalDocs(cardOnly: boolean): Record<LegalDocName, Section[]> {
  return { terms: terms(cardOnly), privacy: PRIVACY, policy: policy(cardOnly) };
}

/** The wallet copy (wallet features on). */
export const LEGAL_DOCS = legalDocs(false);
/** The card-only DRAFT copy (needs owner approval). */
export const LEGAL_DOCS_CARD_ONLY = legalDocs(true);

/** Every catalog key a document uses (for the "no key is missing" unit test). */
export function keysOf(sections: Section[]): string[] {
  const out: string[] = [];
  for (const s of sections) {
    if (s.heading) out.push(s.heading);
    for (const b of s.blocks) {
      switch (b.t) {
        case 'p':
        case 'h3':
          out.push(b.k);
          break;
        case 'ul':
          out.push(...b.ks);
          break;
        case 'ol':
          for (const i of b.items) out.push(i.k, ...(i.subs ?? []));
          break;
        case 'link':
          out.push(b.prefix, b.link);
          if (b.suffix && b.suffix !== '.') out.push(b.suffix);
          break;
        case 'contact':
          out.push('dpoTitle', 'dpoNameLabel', 'dpoAddressLabel', 'dpoEmailLabel', 'dpoMobileLabel');
          break;
      }
    }
  }
  return out;
}
