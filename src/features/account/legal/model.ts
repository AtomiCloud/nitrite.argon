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

export const TERMS: Section[] = [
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
  sec('limitations', 'limitationsHeading', ps('limitationsBody1', 'limitationsBody2')),
  sec(
    'fees',
    'feesHeading',
    p('feesIntro'),
    { t: 'h3', k: 'feesTicketHeading' },
    p('feesTicketBody'),
    { t: 'h3', k: 'feesPriorityHeading' },
    p('feesPriorityBody'),
    { t: 'h3', k: 'feesCancellationHeading' },
    p('feesCancellationBody'),
    { t: 'h3', k: 'feesTerminationHeading' },
    p('feesTerminationBody'),
    { t: 'h3', k: 'feesWithdrawalHeading' },
    ps('feesWithdrawalBody1', 'feesWithdrawalBody2'),
  ),
  sec(
    'responsibilities',
    'responsibilitiesHeading',
    ps('responsibilitiesBody1', 'responsibilitiesBody2', 'responsibilitiesBody3'),
  ),
  sec('covid', 'covidHeading', p('covidIntro'), ul('covidItem', 5), { t: 'h3', k: 'clause1Heading' }, p('clause1Body')),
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
  sec('delivery', 'deliveryHeading', p('deliveryIntro'), ul('deliveryItem', 8)),
  sec(
    'fair-use',
    'fairUseHeading',
    p('fairUseIntro'),
    ul('fairUseItem', 4),
    p('fairUseConsequencesIntro'),
    ul('fairUseConsequence', 4),
    p('fairUseReserve'),
  ),
  sec('interests', 'interestsHeading', p('interestsIntro'), ul('interestsItem', 7)),
];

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
  sec('withdrawing', 'withdrawingHeading', ol('withdrawingItem', 4)),
  sec('access', 'accessHeading', ol('accessItem', 3)),
  sec('protection', 'protectionHeading', ol('protectionItem', 2)),
  sec('accuracy', 'accuracyHeading', { t: 'ol', items: [{ k: 'accuracyItem' }] }),
  sec('retention', 'retentionHeading', ol('retentionItem', 2)),
  sec('transfers', 'transfersHeading', { t: 'ol', items: [{ k: 'transfersItem' }] }),
  sec('dpo', 'dpoHeading', { t: 'ol', items: [{ k: 'dpoItem' }] }, { t: 'contact' }),
  sec('effect', 'effectHeading', ol('effectItem', 2)),
];

export const POLICY: Section[] = [
  sec('ticket-refunds', 'ticketRefundsHeading', ul('ticketRefundsItem', 2)),
  sec('cancellations', 'cancellationsHeading', p('cancellationsBody')),
  sec('wallet-withdrawal', 'walletWithdrawalHeading', ps('walletWithdrawalBody1', 'walletWithdrawalBody2')),
  sec('booking-process', 'bookingProcessHeading', ol('bookingProcessStep', 6)),
];

export const LEGAL_DOCS: Record<LegalDocName, Section[]> = { terms: TERMS, privacy: PRIVACY, policy: POLICY };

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
