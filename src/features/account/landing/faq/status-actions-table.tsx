import { Check, X } from 'lucide-react';
import { FaqTable } from './faq-table';
import { FaqStatus } from './status-chip';
import { actionRows, TERMINATE_HOURS } from './status-model';
import { Chip, faqT } from './ui';

/** "What can I do?" by status: which statuses allow Cancel and Terminate, from the same model the tests pin to the product. */
export async function StatusActionsTable() {
  const t = await faqT();
  const yes = (note?: string) => (
    <span className="flex flex-col items-start gap-1">
      <Chip tone="success">
        <Check className="size-4" aria-hidden="true" />
        {t('bb.q4.table.yes')}
      </Chip>
      {note ? <span className="text-base leading-snug">{note}</span> : null}
    </span>
  );
  const no = (
    <Chip tone="plain">
      <X className="size-4" aria-hidden="true" />
      {t('bb.q4.table.no')}
    </Chip>
  );
  return (
    <FaqTable
      caption={t('bb.q4.table.caption')}
      corner={t('bb.q4.table.corner')}
      columns={[t('bb.q4.table.cancel'), t('bb.q4.table.terminate')]}
      rows={actionRows().map(r => ({
        key: r.statuses.join('-'),
        head: (
          <span className="flex flex-wrap gap-1.5">
            {r.statuses.map(s => (
              <FaqStatus key={s} status={s} />
            ))}
          </span>
        ),
        cells: [r.cancel ? yes() : no, r.terminate ? yes(t('bb.q4.table.until', { hours: TERMINATE_HOURS })) : no],
      }))}
    />
  );
}
