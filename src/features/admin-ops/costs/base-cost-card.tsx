'use client';
import { FieldError } from '@/components/ui/field-error';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage } from '@/lib/api/problem';
import { validateBaseCost } from './base-cost';

/** Current base cost + "set a new one" form (vCostCreate; history is newest-first). */
export function BaseCostCard({ current }: { current: number | null }) {
  const t = useTranslations('admin.costs');
  const tx = useTranslations('adminOps.costs');
  const te = useTranslations('errors');
  const tb = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const code = validateBaseCost(value);
  const valid = code === 'valid';

  async function update() {
    if (!valid || busy) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vCostCreate('1', { cost: Number(value) }), 'Cost failed to update');
    setBusy(false);
    if (r.ok) {
      toast.success(t('costUpdated'));
      setValue('');
      router.refresh();
    } else {
      toast.error(problemMessage(r.problem));
    }
  }

  return (
    <Card data-testid="base-cost-card">
      <CardHeader className="gap-1">
        <CardTitle className="text-muted-foreground text-sm font-medium">{tx('baseCostTitle')}</CardTitle>
        <p className="font-display tabular text-3xl font-extrabold" data-testid="current-cost">
          {current == null ? tx('noBaseCost') : t('currentPrice', { price: f.money(current) })}
        </p>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-start"
          onSubmit={e => {
            e.preventDefault();
            void update();
          }}
        >
          <div className="flex w-full max-w-sm flex-col gap-1.5">
            <label htmlFor={id} className="sr-only">
              {tx('newCostLabel')}
            </label>
            <Input
              id={id}
              data-testid="base-cost-input"
              className="h-11 md:h-10"
              inputMode="decimal"
              placeholder={t('newCostPlaceholder')}
              value={value}
              onChange={e => setValue(e.target.value)}
              aria-invalid={value !== '' && !valid}
              aria-describedby={`${id}-err`}
            />
            <div className="min-h-5">
              <FieldError id={`${id}-err`} className="mt-0">
                {value !== '' && !valid ? te(code) : null}
              </FieldError>
            </div>
          </div>
          <Button
            type="submit"
            data-testid="base-cost-update"
            className="h-11 sm:h-10"
            disabled={!valid}
            loading={busy}
            loadingLabel={tb('updating')}
          >
            {t('updateCost')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
