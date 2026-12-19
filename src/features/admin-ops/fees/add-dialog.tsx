'use client';
import { FieldError } from '@/components/ui/field-error';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { FeeRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { buildFeeReq, nowLocalMinute, seedAddDraft, validateAddDraft, type AddDraft, type AddField } from './add-form';
import type { FeeType } from './fee';
import { useDescribeFee } from './use-describe';

/** Schedule (or immediately apply) a fee change. Mounted fresh per open, so the form re-seeds from the live fee. */
export function AddFeeDialog({
  type,
  current,
  open,
  onOpenChange,
}: {
  type: FeeType;
  current: FeeRes | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('fees');
  const ta = useTranslations('actions');
  const tc = useTranslations('calendar');
  const tb = useTranslations('busy');
  const f = useFormat();
  const describe = useDescribeFee();
  const router = useRouter();
  const uid = useId();
  const [draft, setDraft] = useState<AddDraft>(() => seedAddDraft(current));
  const [min] = useState(() => nowLocalMinute());
  const [touched, setTouched] = useState<Partial<Record<AddField, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const errors = validateAddDraft(draft);

  const set = (k: AddField) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setDraft(d => ({ ...d, [k]: e.target.value }));
    setTouched(x => ({ ...x, [k]: true }));
  };
  const shown = (k: AddField) => (touched[k] ? errors[k] : undefined);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ percentage: true, flatAmount: true, cap: true, effectiveAt: true });
    if (submitting || Object.keys(validateAddDraft(draft)).length > 0) return;
    const req = buildFeeReq(draft);
    // decided from what we sent, not the response, so clock skew cannot flip it
    const scheduled = req.effectiveAt != null && new Date(req.effectiveAt).getTime() > Date.now();
    setSubmitting(true);
    const r = await callApi(() => browserApi().vFeeCreate(type, '1.0', req), t('add.updateError'));
    setSubmitting(false);
    if (!r.ok) {
      toast.error(problemMessage(r.problem));
      return;
    }
    const desc = describe(r.data);
    toast.info(
      scheduled
        ? t('add.scheduledSuccess', { desc, date: f.dateTime(r.data.effectiveAt) })
        : t('add.success', { desc }),
    );
    onOpenChange(false);
    router.refresh();
  }

  const field = (
    k: AddField,
    label: string,
    input: { prefix?: string; suffix?: string; hint?: string; type?: string; placeholder?: string; min?: string },
  ) => {
    const err = shown(k);
    const id = `${uid}-${k}`;
    return (
      <div className="flex flex-col gap-2">
        <Label id={`${id}-label`} htmlFor={id}>
          {label}
        </Label>
        <div className="flex items-center gap-2">
          {input.prefix ? (
            <span className="text-muted-foreground w-8 text-sm" aria-hidden="true">
              {input.prefix}
            </span>
          ) : null}
          {input.type === 'datetime-local' ? (
            <DateTimePicker
              id={id}
              labelId={`${id}-label`}
              data-testid={`fee-add-${k}`}
              className="flex-1"
              min={input.min}
              placeholder={tc('pickDate')}
              timeLabel={tc('time')}
              value={draft[k]}
              onChange={v => {
                setDraft(d => ({ ...d, [k]: v }));
                setTouched(x => ({ ...x, [k]: true }));
              }}
              aria-invalid={err ? true : undefined}
              aria-describedby={`${id}-msg`}
            />
          ) : (
            <Input
              id={id}
              name={k}
              data-testid={`fee-add-${k}`}
              className="h-11 flex-1 tabular-nums md:h-9"
              inputMode="decimal"
              placeholder={input.placeholder}
              value={draft[k]}
              onChange={set(k)}
              aria-invalid={err ? true : undefined}
              aria-describedby={`${id}-msg`}
            />
          )}
          {input.suffix ? (
            <span className="text-muted-foreground text-sm" aria-hidden="true">
              {input.suffix}
            </span>
          ) : null}
        </div>
        {err ? (
          <FieldError id={`${id}-msg`}>{t(`add.${err}`)}</FieldError>
        ) : (
          <p id={`${id}-msg`} className="text-muted-foreground text-sm">
            {input.hint}
          </p>
        )}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={o => (submitting ? undefined : onOpenChange(o))}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" data-testid="fee-add-dialog">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{t('add.title', { type: t(`types.${type}`) })}</DialogTitle>
            <DialogDescription>{t('add.intro')}</DialogDescription>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">{t('add.zeroHint')}</p>
          {field('percentage', t('add.percentageLabel'), { suffix: '%', placeholder: t('add.percentagePlaceholder') })}
          {field('flatAmount', t('add.flatLabel'), { prefix: 'S$', placeholder: t('add.flatPlaceholder') })}
          {field('cap', t('add.capLabel'), {
            prefix: 'S$',
            placeholder: t('add.capPlaceholder'),
            hint: t('add.capHint'),
          })}
          {field('effectiveAt', t('add.effectiveFrom'), { type: 'datetime-local', min, hint: t('add.effectiveHint') })}
          <DialogFooter className="bg-background sticky -bottom-6 z-10 -mx-6 -mb-6 gap-2 border-t px-6 py-4 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 md:h-9"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {ta('cancel')}
            </Button>
            <Button
              type="submit"
              className="h-11 md:h-9"
              loading={submitting}
              loadingLabel={tb('saving')}
              data-testid="fee-add-save"
            >
              {t('add.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
