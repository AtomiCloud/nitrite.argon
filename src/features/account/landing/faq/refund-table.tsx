import { Check, X } from 'lucide-react';
import { FaqTable } from './faq-table';
import { cancelOutcome, ticketStates } from './refund-model';
import { Chip, faqT } from './ui';

/** Refund eligibility by ticket status (cancelling itself is always allowed: the lead says so), from the same model as the toggle. */
export async function RefundTable() {
  const t = await faqT();
  return (
    <FaqTable
      caption={t('bb.cancel.caption')}
      corner={t('bb.cancel.corner')}
      columns={[t('bb.cancel.refundRow')]}
      rows={ticketStates.map(s => {
        const full = cancelOutcome(s).refund === 'full';
        return {
          head: t(`bb.cancel.${s}`),
          cells: [
            full ? (
              <Chip key={s} tone="success">
                <Check className="size-4" aria-hidden="true" />
                {t('bb.cancel.refundFull')}
              </Chip>
            ) : (
              <Chip key={s} tone="danger">
                <X className="size-4" aria-hidden="true" />
                {t('bb.cancel.refundNone')}
              </Chip>
            ),
          ],
        };
      })}
    />
  );
}
