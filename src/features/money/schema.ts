// zod/mini: these forms validate in the browser; the mini build tree-shakes to the checks used here.
// (z.number() never accepts Infinity in zod 4, so the old `.finite()` calls were no-ops and are gone.)
import { z } from 'zod/mini';

export type Translate = (key: string, values?: Record<string, string | number>) => string;

export function topUpSchema(t: Translate) {
  return z.object({
    amount: z.coerce.number({ error: t('validation.topup.finite') }).check(
      z.gte(5, t('validation.topup.min', { min: 5 })),
      z.refine(
        n => {
          const parts = n.toString().split('.');
          return parts.length !== 2 || parts[1].length <= 2;
        },
        t('validation.topup.precision', { max: 2 }),
      ),
    ),
  });
}

export function makeTransferSchema(t: Translate) {
  return z.object({
    amount: z.coerce
      .number({ error: t('validation.transfer.amountFinite') })
      .check(z.gt(0, t('validation.transfer.amountGt', { min: 0 }))),
    desc: z
      .string()
      .check(
        z.minLength(2, t('validation.transfer.descMin', { min: 2 })),
        z.maxLength(4096, t('validation.transfer.descMax', { max: 4096 })),
      ),
  });
}
