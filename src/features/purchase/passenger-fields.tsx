'use client';
import { CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Checkbox } from '@/components/ui/checkbox';
import { DatePicker } from '@/components/ui/date-picker';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { fromPickerDate, toPickerDate } from '@/lib/time/date-picker';
import { cn } from '@/lib/utils';
import type { PassengerSummary } from './model';
import { PassengerPicker } from './passenger-picker';
import { fromZincDateString, minPassportExpiry, type PassengerDraft, type PassengerField } from './schema';

export const PASSENGER_FIELDS: PassengerField[] = ['fullName', 'passportNumber', 'passportExpiry', 'gender'];

/** A saved passenger as the draft the form edits. */
export function draftFromSummary(p: PassengerSummary): PassengerDraft {
  return {
    fullName: p.fullName,
    gender: p.gender,
    passportNumber: p.passportNumber,
    passportExpiry: fromZincDateString(p.passportExpiry),
  };
}

/**
 * The passenger form: saved-passenger chips, then name, passport, expiry and gender. The checkout and the cart's
 * "edit passenger" sheet render the SAME fields, so the rules and the copy never drift apart. The state (draft,
 * touched, errors) stays with the caller.
 */
export function PassengerFields({
  ids,
  passengers,
  selected,
  onChoose,
  draft,
  onUpdate,
  shownError,
  isValid,
  fieldRef,
  travelDate,
  save,
}: {
  ids: string;
  passengers: PassengerSummary[];
  selected: string | null;
  onChoose: (p: PassengerSummary | null) => void;
  draft: PassengerDraft;
  onUpdate: <K extends PassengerField>(k: K, v: PassengerDraft[K]) => void;
  shownError: (k: PassengerField) => string | undefined;
  isValid: (k: 'fullName' | 'passportNumber') => boolean;
  /** the ref callback of a field, so the caller can focus the first invalid one */
  fieldRef: (k: PassengerField) => (el: HTMLElement | null) => void;
  travelDate: Date;
  /** the "save for next time" checkbox, when it applies */
  save?: { checked: boolean; onChange: (v: boolean) => void };
}) {
  const t = useTranslations('bookings.purchase');
  const tf = useTranslations('flow');
  const tfields = useTranslations('fields');
  const tx = useTranslations('purchaseFlow');
  const choose = onChoose;
  const update = onUpdate;
  return (
    <>
      {passengers.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <Label id={`${ids}-saved-label`} htmlFor={`${ids}-saved`} className="text-sm font-medium">
            {tf('savedPassengers')}
          </Label>
          <PassengerPicker
            id={`${ids}-saved`}
            labelId={`${ids}-saved-label`}
            passengers={passengers}
            selected={selected}
            onSelect={choose}
          />
        </div>
      ) : null}

      <Field id={`${ids}-name`} label={tfields('fullName')} error={shownError('fullName')}>
        <div className="relative">
          <Input
            id={`${ids}-name`}
            ref={fieldRef('fullName')}
            autoComplete="name"
            autoCapitalize="characters"
            enterKeyHint="next"
            placeholder={t('fullNamePlaceholder')}
            value={draft.fullName}
            aria-invalid={shownError('fullName') ? true : undefined}
            aria-describedby={shownError('fullName') ? `${ids}-name-err` : undefined}
            onChange={e => update('fullName', e.target.value)}
            className="h-12 pr-10 text-base"
          />
          <ValidMark show={isValid('fullName')} label={tx('fieldOk')} />
        </div>
      </Field>

      <Field id={`${ids}-pp`} label={tfields('passportNumber')} error={shownError('passportNumber')}>
        <div className="relative">
          <Input
            id={`${ids}-pp`}
            ref={fieldRef('passportNumber')}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            placeholder={t('passportNumberPlaceholder')}
            value={draft.passportNumber}
            aria-invalid={shownError('passportNumber') ? true : undefined}
            aria-describedby={shownError('passportNumber') ? `${ids}-pp-err` : undefined}
            onChange={e => update('passportNumber', e.target.value.trim())}
            className="h-12 pr-10 text-base uppercase"
          />
          <ValidMark show={isValid('passportNumber')} label={tx('fieldOk')} />
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Field
          id={`${ids}-exp`}
          label={t('passportExpiry')}
          hint={tf('passportExpiryHelp')}
          error={shownError('passportExpiry')}
        >
          <DatePicker
            id={`${ids}-exp`}
            labelId={`${ids}-exp-label`}
            ref={fieldRef('passportExpiry')}
            size="lg"
            value={draft.passportExpiry ? fromPickerDate(draft.passportExpiry) : undefined}
            placeholder={tf('passportExpiryPick')}
            min={fromPickerDate(minPassportExpiry(travelDate))}
            max={fromPickerDate(new Date(travelDate.getFullYear() + 30, 11, 31))}
            aria-invalid={shownError('passportExpiry') ? true : undefined}
            aria-describedby={shownError('passportExpiry') ? `${ids}-exp-err` : `${ids}-exp-hint`}
            onChange={d => update('passportExpiry', d ? toPickerDate(d) : null)}
          />
        </Field>

        <Field id={`${ids}-gender`} label={tfields('gender')} error={shownError('gender')}>
          <ToggleGroup
            id={`${ids}-gender`}
            type="single"
            variant="outline"
            value={draft.gender}
            onValueChange={v => update('gender', v)}
            aria-invalid={shownError('gender') ? true : undefined}
            className="h-12"
            ref={fieldRef('gender')}
          >
            <ToggleGroupItem value="M" aria-label={t('male')} className="h-12 w-16 text-base">
              M
            </ToggleGroupItem>
            <ToggleGroupItem value="F" aria-label={t('female')} className="h-12 w-16 text-base">
              F
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>
      </div>

      {save ? (
        <label htmlFor={`${ids}-save`} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <Checkbox id={`${ids}-save`} checked={save.checked} onCheckedChange={v => save.onChange(v === true)} />
          {t('savePassenger')}
        </label>
      ) : null}
    </>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label id={`${id}-label`} htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error ? (
        <FieldError id={`${id}-err`}>{error}</FieldError>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A green check inside a field whose value passes the rules; the word is for screen readers. */
export function ValidMark({ show, label }: { show: boolean; label: string }) {
  return show ? (
    <span
      className="text-success pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
      data-testid="field-valid"
    >
      <CircleCheck className="size-4" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  ) : null;
}
