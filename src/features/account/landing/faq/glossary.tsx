import { PriorityBadge } from '@/features/trips/trip-bits';
import { FaqTable } from './faq-table';
import { FaqStatus } from './status-chip';
import { GLOSSARY_STATUSES, TERMINATE_HOURS, WORD_KEYS } from './status-model';
import { faqT } from './ui';

/**
 * The terminology block: every booking status as its real chip with one plain line, then the words we use
 * (priority vs standard queue, timeslot, pre-order, KTMB release …). Real tables, so a screen reader gets the
 * headers; on a phone each row becomes a small card (FaqTable).
 */
export async function Glossary() {
  const t = await faqT();
  return (
    <div className="flex flex-col gap-4">
      <FaqTable
        caption={t('bb.glossary.statusCaption')}
        corner={t('bb.glossary.statusCorner')}
        columns={[t('bb.glossary.statusMeaning')]}
        rows={GLOSSARY_STATUSES.map(s => ({
          key: s,
          head: <FaqStatus status={s} />,
          cells: [t(`bb.glossary.status.${s}`, { hours: TERMINATE_HOURS })],
        }))}
      />
      <FaqTable
        caption={t('bb.glossary.wordsCaption')}
        corner={t('bb.glossary.wordsCorner')}
        columns={[t('bb.glossary.wordsMeaning')]}
        rows={WORD_KEYS.map(k => ({
          key: k,
          head:
            k === 'priority' ? (
              <span className="flex flex-wrap items-center gap-2">
                {t(`bb.glossary.words.${k}.term`)}
                <span data-status-chip className="inline-flex">
                  <PriorityBadge className="text-sm" />
                </span>
              </span>
            ) : (
              t(`bb.glossary.words.${k}.term`)
            ),
          cells: [t(`bb.glossary.words.${k}.line`, { hours: TERMINATE_HOURS })],
        }))}
      />
    </div>
  );
}
