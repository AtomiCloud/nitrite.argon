'use client';
import { FieldError } from '@/components/ui/field-error';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SlotMatchersFields } from '@/features/admin-ops/shared/slot-matchers';
import { browserApi } from '@/lib/api/browser';
import type { DiscountPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import {
  buildCreateReq,
  buildUpdateReq,
  emptyDraft,
  isValid,
  seedDraft,
  validateDraft,
  type DiscountDraft,
} from './logic';
import { DISCOUNT_MATCH_MODES, DISCOUNT_MATCH_TYPES, DISCOUNT_TYPES } from './status';

/** Create (no `discount`) or update (with `discount`) dialog; same form either way. */
export function DiscountFormDialog({ discount }: { discount?: DiscountPrincipalRes }) {
  const mode = discount ? 'update' : 'create';
  const tAll = useTranslations('discounts') as unknown as (k: string, v?: Record<string, unknown>) => string;
  const t = (k: string, v?: Record<string, unknown>) =>
    tAll(k === 'toggle' || k === 'matchTarget' || k === 'addMatchTarget' ? `create.${k}` : `${mode}.${k}`, v);
  const to = useTranslations('adminOps.discounts');
  const tf = useTranslations('fields');
  const ts = useTranslations('status');
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DiscountDraft>(() => (discount ? seedDraft(discount) : emptyDraft()));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = validateDraft(draft);
  const show = touched;
  const set = (patch: Partial<DiscountDraft>) => setDraft(d => ({ ...d, ...patch }));
  const err = (k: string | undefined) => (show && k ? to(`errors.${k}`) : null);
  const reseed = () => {
    setDraft(discount ? seedDraft(discount) : emptyDraft());
    setTouched(false);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!isValid(errors) || busy) return;
    setBusy(true);
    const r = discount
      ? await callApi(
          () => browserApi().vDiscountUpdate(discount.id, '1.0', buildUpdateReq(discount, draft)),
          t('updateError'),
        )
      : await callApi(() => browserApi().vDiscountCreate('1.0', buildCreateReq(draft)), t('createError'));
    setBusy(false);
    if (r.ok) {
      toast.info(
        discount
          ? to('updatedToast', { name: r.data.record.name ?? '' })
          : to('createdToast', { name: r.data.record.name ?? '' }),
      );
      setOpen(false);
      if (!discount) reseed();
      router.refresh();
    } else {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
    }
  }

  const field = (key: string, label: string, control: React.ReactNode, message: string | null) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${uid}-${key}`} className="text-sm font-medium">
        {label}
      </label>
      {control}
      <FieldError id={`${uid}-${key}-err`}>{message}</FieldError>
    </div>
  );

  const isPercent = draft.type === 'Percentage';

  return (
    <Dialog
      open={open}
      onOpenChange={o => {
        setOpen(o);
        if (o) reseed();
      }}
    >
      <DialogTrigger asChild>
        {discount ? (
          <Button
            variant="outline"
            size="icon"
            className="size-11 md:size-10"
            aria-label={to('edit', { name: discount.record.name ?? '' })}
            data-testid="discount-edit"
          >
            <Pencil aria-hidden="true" />
          </Button>
        ) : (
          <Button className="h-11 md:h-10" data-testid="discount-create">
            <Plus aria-hidden="true" />
            {t('trigger')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" data-testid="discount-form">
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('intro')}</DialogDescription>
          </DialogHeader>
          <Alert>
            <AlertTitle>{t('takeNote')}</AlertTitle>
            <AlertDescription>{t('noteBody')}</AlertDescription>
          </Alert>

          {field(
            'name',
            tf('name'),
            <Input
              id={`${uid}-name`}
              className="h-11"
              value={draft.name}
              onChange={e => set({ name: e.target.value })}
              aria-invalid={show && !!errors.name}
              aria-describedby={`${uid}-name-err`}
              data-testid="discount-name"
            />,
            err(errors.name),
          )}
          {field(
            'description',
            tf('description'),
            <Input
              id={`${uid}-description`}
              className="h-11"
              value={draft.description}
              onChange={e => set({ description: e.target.value })}
              aria-invalid={show && !!errors.description}
              aria-describedby={`${uid}-description-err`}
              data-testid="discount-description"
            />,
            err(errors.description),
          )}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex flex-col gap-1.5">
              <span id={`${uid}-type-l`} className="text-sm font-medium">
                {to('typeLabel')}
              </span>
              <ToggleGroup
                type="single"
                variant="outline"
                value={draft.type}
                onValueChange={v => v && set({ type: v })}
                aria-labelledby={`${uid}-type-l`}
              >
                {DISCOUNT_TYPES.map(v => (
                  <ToggleGroupItem
                    key={v}
                    value={v}
                    className="h-11 px-4"
                    aria-label={t('toggle', { label: ts(`discountType.${v}`) })}
                  >
                    {ts(`discountType.${v}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex-1">
              {field(
                'amount',
                isPercent ? to('amountPercent') : `${to('amountFlat')} (S$)`,
                <div className="flex items-center gap-2">
                  <Input
                    id={`${uid}-amount`}
                    className="tabular h-11"
                    inputMode="decimal"
                    value={draft.amount}
                    onChange={e => set({ amount: e.target.value })}
                    aria-invalid={show && !!errors.amount}
                    aria-describedby={`${uid}-amount-err`}
                    data-testid="discount-amount"
                  />
                  <span aria-hidden="true" className="text-muted-foreground text-lg">
                    {isPercent ? '%' : 'S$'}
                  </span>
                </div>,
                err(errors.amount),
              )}
            </div>
          </div>

          <fieldset className="flex flex-col gap-3 rounded-xl border p-3">
            <legend className="px-1 text-sm font-semibold">{to('matchTargets')}</legend>
            <div className="flex flex-col gap-1.5">
              <span id={`${uid}-mode-l`} className="text-sm font-medium">
                {to('matchModeLabel')}
              </span>
              <ToggleGroup
                type="single"
                variant="outline"
                className="flex-wrap"
                value={draft.matchMode}
                onValueChange={v => v && set({ matchMode: v })}
                aria-labelledby={`${uid}-mode-l`}
              >
                {DISCOUNT_MATCH_MODES.map(v => (
                  <ToggleGroupItem
                    key={v}
                    value={v}
                    className="h-11 px-3"
                    aria-label={t('toggle', { label: ts(`discountMode.${v}`) })}
                  >
                    {ts(`discountMode.${v}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            {draft.matchMode === 'None' && draft.matches.length === 0 ? (
              <p className="text-muted-foreground text-sm">{to('noneModeHint')}</p>
            ) : null}
            {draft.matches.map((m, i) => {
              const e = show ? errors.matches[i] : undefined;
              const update = (patch: Partial<typeof m>) =>
                set({ matches: draft.matches.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div
                  key={i}
                  className="flex flex-col gap-2 sm:flex-row sm:items-start"
                  data-testid="discount-match-row"
                >
                  <div className="flex flex-1 flex-col gap-1">
                    <Input
                      className="h-11"
                      aria-label={`${to('matchValue')} ${i + 1}`}
                      placeholder={t('matchTarget')}
                      value={m.value}
                      onChange={ev => update({ value: ev.target.value })}
                      aria-invalid={!!e?.value}
                      aria-describedby={e?.value ? `${uid}-match-${i}-value-err` : undefined}
                    />
                    <FieldError id={`${uid}-match-${i}-value-err`}>
                      {e?.value ? to(`errors.${e.value}`) : null}
                    </FieldError>
                  </div>
                  <div className="flex flex-col gap-1">
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      value={m.matchType}
                      onValueChange={v => v && update({ matchType: v })}
                      aria-label={`${to('matchTypeLabel')} ${i + 1}`}
                    >
                      {DISCOUNT_MATCH_TYPES.map(v => (
                        <ToggleGroupItem key={v} value={v} className="h-11 px-3">
                          {ts(`discountMatchType.${v}`)}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                    <FieldError id={`${uid}-match-${i}-type-err`}>
                      {e?.matchType ? to(`errors.${e.matchType}`) : null}
                    </FieldError>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="text-destructive size-11 shrink-0"
                    aria-label={to('removeMatch', { n: i + 1 })}
                    onClick={() => set({ matches: draft.matches.filter((_, j) => j !== i) })}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              );
            })}
            <Button
              type="button"
              variant="secondary"
              className="h-11 self-start"
              disabled={draft.matchMode === 'None'}
              onClick={() => set({ matches: [...draft.matches, { matchType: '', value: '' }] })}
              data-testid="discount-add-match"
            >
              <Plus aria-hidden="true" />
              {t('addMatchTarget')}
            </Button>
          </fieldset>

          <SlotMatchersFields
            draft={draft.matchers}
            onChange={matchers => set({ matchers })}
            errors={show ? errors.matchers : []}
            leadMode="atLeast"
          />

          <DialogFooter className="bg-background sticky -bottom-6 z-10 -mx-6 -mb-6 border-t px-6 py-4">
            <Button type="submit" className="h-11 w-full sm:w-auto" disabled={busy} data-testid="discount-submit">
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {busy ? to('saving') : t('trigger')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
