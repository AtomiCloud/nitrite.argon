'use client';
import { AlertTriangle, CalendarDays, ChevronDown, Loader2, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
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
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { PassengerPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import {
  fromZincDateString,
  minPassportExpiry,
  toZincDateString,
  validatePassenger,
  type PassengerDraft,
  type PassengerField,
} from '@/features/purchase/schema';
import { cn } from '@/lib/utils';
import { STICKY_FOOTER } from './trip-bits';

const FIELDS: PassengerField[] = ['fullName', 'passportNumber', 'passportExpiry', 'gender'];

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Create / edit a saved passenger (argon Create/UpdatePassengers). Same rules
 * as checkout (features/purchase/schema.ts); the passport must be valid 6
 * months from today (argon had no travel date here). Errors show for fields
 * the user has touched, and for all of them on submit; they re-render in the
 * active language because validation reruns on every render.
 */
export function PassengerFormDialog({
  passenger,
  userId,
  triggerClassName,
}: {
  /** present = edit mode */
  passenger?: PassengerPrincipalRes;
  /** owner of the passenger being created / edited */
  userId: string;
  triggerClassName?: string;
}) {
  const edit = passenger != null;
  const t = useTranslations('passengers');
  const tv = useTranslations('passengers.create.validation');
  const tn = useTranslations('trips.passengers');
  const tf = useTranslations('fields');
  const tflow = useTranslations('flow');
  const f = useFormat();
  const router = useRouter();
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const initial = (): PassengerDraft =>
    edit
      ? {
          fullName: passenger.fullName ?? '',
          gender: passenger.gender ?? '',
          passportNumber: passenger.passportNumber ?? '',
          passportExpiry: fromZincDateString(passenger.passportExpiry),
        }
      : { fullName: '', gender: '', passportNumber: '', passportExpiry: null };
  const [draft, setDraft] = useState<PassengerDraft>(initial);
  const [touched, setTouched] = useState<Partial<Record<PassengerField, boolean>>>({});

  const messages = {
    fullNameMin: tv('fullNameMin'),
    fullNameMax: tv('fullNameMax'),
    fullNameRegex: tv('fullNameRegex'),
    passportNumberRegex: tv('passportNumberRegex'),
    passportNumberMin: tv('passportNumberMin'),
    passportNumberMax: tv('passportNumberMax'),
    passportExpiryMin: tv('passportExpiryMin'),
    gender: tflow('genderRequired'),
  };
  const today = new Date();
  const earliest = minPassportExpiry(today);
  const validation = validatePassenger(draft, today, messages);
  const errors = validation.ok ? {} : validation.errors;
  const shown = (k: PassengerField) => (touched[k] ? errors[k] : undefined);

  function update<K extends PassengerField>(k: K, v: PassengerDraft[K]) {
    setDraft(d => ({ ...d, [k]: v }));
    setTouched(s => ({ ...s, [k]: true }));
  }

  function onOpenChange(next: boolean) {
    if (submitting) return;
    setOpen(next);
    if (next) {
      // always start from the saved values (edit) or empty (create)
      setDraft(initial());
      setTouched({});
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validation.ok) {
      setTouched(Object.fromEntries(FIELDS.map(k => [k, true])));
      return;
    }
    const body = {
      fullName: validation.value.fullName,
      gender: validation.value.gender,
      passportNumber: validation.value.passportNumber,
      passportExpiry: toZincDateString(validation.value.passportExpiry),
    };
    setSubmitting(true);
    const api = browserApi();
    const r = edit
      ? await callApi(() => api.vPassengerUpdate(passenger.id, '1.0', body, { userId }), t('update.errorToast'))
      : await callApi(() => api.vPassengerCreate(userId, '1.0', body), t('create.errorToast'));
    setSubmitting(false);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.info(
      edit
        ? t('update.successToast', { name: r.data.fullName ?? '' })
        : t('create.successToast', { name: r.data.fullName ?? '' }),
    );
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {edit ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={tn('editLabel', { name: passenger.fullName ?? '' })}
            data-testid="edit-passenger"
          >
            <Pencil aria-hidden="true" />
          </Button>
        ) : (
          <Button className={cn('h-11', triggerClassName)} data-testid="create-passenger">
            <Plus aria-hidden="true" />
            {t('create.trigger')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{edit ? t('update.title') : t('create.title')}</DialogTitle>
            <DialogDescription>{edit ? t('update.subtitle') : t('create.subtitle')}</DialogDescription>
          </DialogHeader>

          <Alert className="border-warning/50 bg-warning-soft text-warning-soft-foreground">
            <AlertTriangle />
            <AlertTitle>{t('alert.takeNote')}</AlertTitle>
            <AlertDescription className="text-warning-soft-foreground/90">
              <p>
                {t('alert.detailsLead')} <span className="underline">{t('alert.not')}</span> {t('alert.refundedTrail')}
              </p>
            </AlertDescription>
          </Alert>

          <Field id={`${ids}-name`} label={tf('fullName')} error={shown('fullName')}>
            <Input
              id={`${ids}-name`}
              autoComplete="off"
              placeholder={t('create.fullNamePlaceholder')}
              value={draft.fullName}
              aria-invalid={shown('fullName') ? true : undefined}
              aria-describedby={shown('fullName') ? `${ids}-name-err` : undefined}
              onChange={e => update('fullName', e.target.value)}
              className="h-12 text-base"
            />
          </Field>

          <Field id={`${ids}-pp`} label={tf('passportNumber')} error={shown('passportNumber')}>
            <Input
              id={`${ids}-pp`}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder={tf('passportNumber')}
              value={draft.passportNumber}
              aria-invalid={shown('passportNumber') ? true : undefined}
              aria-describedby={shown('passportNumber') ? `${ids}-pp-err` : undefined}
              onChange={e => update('passportNumber', e.target.value.trim())}
              className="h-12 text-base uppercase"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Field
              id={`${ids}-exp`}
              label={t('passportExpiryLabel')}
              hint={tflow('passportExpiryHelp')}
              error={shown('passportExpiry')}
            >
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    id={`${ids}-exp`}
                    type="button"
                    variant="outline"
                    aria-invalid={shown('passportExpiry') ? true : undefined}
                    aria-describedby={shown('passportExpiry') ? `${ids}-exp-err` : `${ids}-exp-hint`}
                    className={cn(
                      'bg-card text-foreground h-12 w-full justify-start text-base font-normal shadow-xs',
                      !draft.passportExpiry && 'text-muted-foreground',
                    )}
                  >
                    <CalendarDays aria-hidden="true" />
                    {draft.passportExpiry
                      ? f.calendarDate(draft.passportExpiry, { dateStyle: 'long' })
                      : tflow('passportExpiryPick')}
                    <ChevronDown className="ml-auto opacity-60" aria-hidden="true" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto p-0">
                  <Calendar
                    mode="single"
                    captionLayout="dropdown"
                    selected={draft.passportExpiry ?? undefined}
                    defaultMonth={draft.passportExpiry ?? earliest}
                    startMonth={new Date(Math.min(earliest.getTime(), draft.passportExpiry?.getTime() ?? Infinity))}
                    endMonth={new Date(today.getFullYear() + 30, 11)}
                    onSelect={d => update('passportExpiry', d ?? null)}
                  />
                </PopoverContent>
              </Popover>
            </Field>

            <Field id={`${ids}-gender`} label={tf('gender')} error={shown('gender')}>
              <ToggleGroup
                id={`${ids}-gender`}
                type="single"
                variant="outline"
                value={draft.gender}
                onValueChange={v => update('gender', v)}
                aria-invalid={shown('gender') ? true : undefined}
                className="h-12"
              >
                <ToggleGroupItem value="M" aria-label={t('gender.male')} className="h-12 w-16 text-base">
                  M
                </ToggleGroupItem>
                <ToggleGroupItem value="F" aria-label={t('gender.female')} className="h-12 w-16 text-base">
                  F
                </ToggleGroupItem>
              </ToggleGroup>
            </Field>
          </div>

          <DialogFooter className={STICKY_FOOTER}>
            <Button type="submit" size="lg" className="w-full" disabled={submitting} data-testid="submit-passenger">
              {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {edit ? t('update.submit') : t('create.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
