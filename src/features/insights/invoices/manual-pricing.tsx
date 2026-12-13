'use client';

import { useTranslations } from 'next-intl';
import { Plus, Trash2 } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { useFormat } from '@/hooks/use-format';
import { Button, Field, selectClass } from './invoice-ui';
import type { InvoiceController } from './use-invoices';
import type { PreviewPriceLineReq } from './invoices';
import type { ManualPriceLine } from './manual-draft';

/** Named manual adjustments travel unchanged to zinc; money is computed there. */
export function ManualPricing({ c }: { c: InvoiceController }) {
  const t = useTranslations();
  const f = useFormat();
  const manual = c.manual;
  function setLines(key: string, lines: ManualPriceLine[]) {
    c.setManual({ ...manual, surchargeLines: { ...manual.surchargeLines, [key]: lines } });
  }
  return (
    <details className="space-y-4 border-t pt-5">
      <summary className="cursor-pointer text-sm font-medium">{t('analysis.components.title')}</summary>
      <p className="text-muted-foreground text-xs">
        {t('analysis.components.coverage', {
          n: f.number(Number(manual.surchargeCoverage.withBreakdown) || 0),
          m: f.number(Number(manual.surchargeCoverage.total) || 0),
        })}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="inv-coverage-with"
          label={t('analysis.components.colTimes')}
          type="number"
          min={0}
          step={1}
          value={manual.surchargeCoverage.withBreakdown}
          onChange={value =>
            c.setManual({
              ...manual,
              surchargeCoverage: { ...manual.surchargeCoverage, withBreakdown: value },
            })
          }
        />
        <Field
          id="inv-coverage-total"
          label={t('invoices.gathered.tickets')}
          type="number"
          min={0}
          step={1}
          value={manual.surchargeCoverage.total}
          onChange={value =>
            c.setManual({ ...manual, surchargeCoverage: { ...manual.surchargeCoverage, total: value } })
          }
        />
      </div>
      {(c.inputs?.routes ?? []).map(route => {
        const lines = manual.surchargeLines[route.key] ?? [];
        function change(index: number, patch: Partial<ManualPriceLine>) {
          setLines(
            route.key,
            lines.map((line, i) => (i === index ? { ...line, ...patch } : line)),
          );
        }
        return (
          <div key={route.key} className="space-y-4 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">{t(`invoices.routes.${route.key}`)}</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLines(route.key, [...lines, { kind: 'policy', name: '', count: 0, delta: 0 }])}
              >
                <Plus />
                {t('actions.add')}
              </Button>
            </div>
            {lines.map((line, index) => {
              const prefix = `inv-line-${route.key}-${index}`;
              return (
                <div
                  key={prefix}
                  className="grid items-end gap-3 border-t pt-4 sm:grid-cols-2 xl:grid-cols-[1fr_2fr_1fr_1fr_auto]"
                >
                  <div className="space-y-2">
                    <Label htmlFor={`${prefix}-kind`}>{t('admin.costs.policies.title')}</Label>
                    <select
                      id={`${prefix}-kind`}
                      className={selectClass}
                      value={line.kind}
                      onChange={e => change(index, { kind: e.target.value as PreviewPriceLineReq['kind'] })}
                    >
                      {(['policy', 'discount'] as const).map(kind => (
                        <option key={kind} value={kind}>
                          {t(`analysis.components.kind.${kind}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field
                    id={`${prefix}-name`}
                    label={t('analysis.components.colName')}
                    value={line.name}
                    onChange={name => change(index, { name })}
                  />
                  <Field
                    id={`${prefix}-count`}
                    label={t('analysis.components.colTimes')}
                    type="number"
                    step={1}
                    min={0}
                    value={line.count}
                    onChange={value => change(index, { count: value })}
                  />
                  <Field
                    id={`${prefix}-delta`}
                    label={t('analysis.components.colDelta')}
                    type="number"
                    step="0.01"
                    value={line.delta}
                    onChange={value => change(index, { delta: value })}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`${t('actions.remove')} ${line.name || index + 1}`}
                    onClick={() =>
                      setLines(
                        route.key,
                        lines.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 />
                    <span className="xl:sr-only">{t('actions.remove')}</span>
                  </Button>
                </div>
              );
            })}
          </div>
        );
      })}
    </details>
  );
}
