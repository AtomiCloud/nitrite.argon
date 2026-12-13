import { z } from 'zod';

export type Translate = (key: string, values?: Record<string, string | number>) => string;

export function topUpSchema(t: Translate) {
  return z.object({
    amount: z.coerce
      .number({ error: t('validation.topup.finite') })
      .gte(5, t('validation.topup.min', { min: 5 }))
      .finite(t('validation.topup.finite'))
      .refine(
        n => {
          const parts = n.toString().split('.');
          return parts.length !== 2 || parts[1].length <= 2;
        },
        t('validation.topup.precision', { max: 2 }),
      ),
  });
}

export function makeTransferSchema(t: Translate) {
  return z.object({
    amount: z.coerce
      .number({ error: t('validation.transfer.amountFinite') })
      .gt(0, t('validation.transfer.amountGt', { min: 0 }))
      .finite(t('validation.transfer.amountFinite')),
    desc: z
      .string()
      .min(2, t('validation.transfer.descMin', { min: 2 }))
      .max(4096, t('validation.transfer.descMax', { max: 4096 })),
  });
}
