import { FaqTable } from './faq-table';
import { FaqStatus } from './status-chip';
import { MONEY_ROWS, TERMINATE_HOURS } from './status-model';
import { Chip, faqT } from './ui';

/** "Are refunds allowed?": what happens to your money in each status, one short result and one line. */
export async function MoneyTable() {
  const t = await faqT();
  return (
    <FaqTable
      caption={t('bb.q5.table.caption')}
      corner={t('bb.q5.table.corner')}
      columns={[t('bb.q5.table.money')]}
      rows={MONEY_ROWS.map(({ status, tone, second }) => ({
        key: status,
        head: <FaqStatus status={status} />,
        cells: [
          <span key={status} className="flex flex-col items-start gap-1">
            <Chip tone={tone}>{t(`bb.q5.rows.${status}.label`)}</Chip>
            <span className="text-base leading-snug">{t(`bb.q5.rows.${status}.line`, { hours: TERMINATE_HOURS })}</span>
            {second ? (
              <span className="text-base leading-snug">
                {t(`bb.q5.rows.${status}.line2`, { hours: TERMINATE_HOURS })}
              </span>
            ) : null}
          </span>,
        ],
      }))}
    />
  );
}
