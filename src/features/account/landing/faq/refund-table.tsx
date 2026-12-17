import { Check, X } from 'lucide-react';
import { FaqTable } from './faq-table';
import { cancelOutcome, ticketStates } from './refund-model';
import { Chip, faqT } from './ui';

/** Cancel + refund, side by side for "not secured yet" and "secured", built from the same model as the toggle. */
export async function RefundTable() {
  const t = await faqT();
  const outcomes = ticketStates.map(s => cancelOutcome(s));
  const refundChip = (refund: 'full' | 'none') =>
    refund === 'full' ? (
      <Chip tone="success">
        <Check className="size-4" aria-hidden="true" />
        {t('bb.cancel.refundFull')}
      </Chip>
    ) : (
      <Chip tone="danger">
        <X className="size-4" aria-hidden="true" />
        {t('bb.cancel.refundNone')}
      </Chip>
    );
  return (
    <FaqTable
      caption={t('bb.cancel.caption')}
      corner={t('bb.cancel.corner')}
      columns={ticketStates.map(s => t(`bb.cancel.${s}`))}
      rows={[
        {
          head: t('bb.cancel.cancelRow'),
          cells: outcomes.map((o, i) => (
            <Chip key={i} tone="success">
              <Check className="size-4" aria-hidden="true" />
              {o.canCancel ? t('bb.cancel.cancelYes') : ''}
            </Chip>
          )),
        },
        { head: t('bb.cancel.refundRow'), cells: outcomes.map(o => refundChip(o.refund)) },
      ]}
    />
  );
}
