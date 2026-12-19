'use client';
import { useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PASSENGER_FIELDS, PassengerFields, draftFromSummary } from '@/features/purchase/passenger-fields';
import type { PassengerSummary } from '@/features/purchase/model';
import {
  fromZincDateString,
  toZincDateString,
  validatePassenger,
  type PassengerDraft,
  type PassengerField,
} from '@/features/purchase/schema';
import type { CartLine } from './model';
import { lineDate } from './line-view';

/** Edit who travels on one trip of the cart: the checkout's own passenger fields, in a sheet. */
export function PassengerEditDialog({
  line,
  passengers,
  onSave,
  onClose,
}: {
  line: CartLine | null;
  passengers: PassengerSummary[];
  onSave: (id: string, passenger: CartLine['passenger']) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={line != null} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        {/* keyed by the line: opening another trip starts from that trip's passenger */}
        {line ? <EditBody key={line.id} line={line} passengers={passengers} onSave={onSave} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function EditBody({
  line,
  passengers,
  onSave,
  onClose,
}: {
  line: CartLine;
  passengers: PassengerSummary[];
  onSave: (id: string, passenger: CartLine['passenger']) => void;
  onClose: () => void;
}) {
  const t = useTranslations('cart.edit');
  const tp = useTranslations('bookings.purchase');
  const tf = useTranslations('flow');
  const ids = useId();
  const travelDate = lineDate(line);
  const [draft, setDraft] = useState<PassengerDraft>({
    fullName: line.passenger.fullName,
    gender: line.passenger.gender,
    passportNumber: line.passenger.passportNumber,
    passportExpiry: fromZincDateString(line.passenger.passportExpiry),
  });
  const [touched, setTouched] = useState<Partial<Record<PassengerField, boolean>>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const refs = useRef<Partial<Record<PassengerField, HTMLElement | null>>>({});

  const messages = {
    fullNameMin: tp('fullNameMin'),
    fullNameMax: tp('fullNameMax'),
    fullNameRegex: tp('fullNameRegex'),
    passportNumberRegex: tp('passportNumberRegex'),
    passportNumberMin: tp('passportNumberMin'),
    passportNumberMax: tp('passportNumberMax'),
    passportExpiryMin: tp('passportExpiryMin'),
    gender: tf('genderRequired'),
  };
  const validation = validatePassenger(draft, travelDate, messages);
  const errors = validation.ok ? {} : validation.errors;
  const shownError = (k: PassengerField) => (touched[k] ? errors[k] : undefined);
  const isValid = (k: 'fullName' | 'passportNumber') => touched[k] === true && !errors[k] && draft[k].length > 0;

  function save() {
    if (!validation.ok) {
      setTouched({ fullName: true, gender: true, passportNumber: true, passportExpiry: true });
      const first = PASSENGER_FIELDS.find(k => errors[k]);
      if (first) refs.current[first]?.focus();
      return;
    }
    const v = validation.value;
    onSave(line.id, {
      fullName: v.fullName,
      gender: v.gender,
      passportNumber: v.passportNumber,
      passportExpiry: toZincDateString(v.passportExpiry),
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('title')}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-4">
        <PassengerFields
          ids={ids}
          passengers={passengers}
          selected={selected}
          onChoose={p => {
            if (p == null) {
              setDraft({ fullName: '', gender: '', passportNumber: '', passportExpiry: null });
              setTouched({});
              setSelected(null);
            } else {
              setDraft(draftFromSummary(p));
              setTouched({ fullName: true, gender: true, passportNumber: true, passportExpiry: true });
              setSelected(p.id);
            }
          }}
          draft={draft}
          onUpdate={(k, v) => {
            setDraft(d => ({ ...d, [k]: v }));
            setTouched(s => ({ ...s, [k]: true }));
            setSelected(null);
          }}
          shownError={shownError}
          isValid={isValid}
          fieldRef={k => el => {
            refs.current[k] = el;
          }}
          travelDate={travelDate}
        />
      </div>
      <DialogFooter className="gap-2 sm:flex-col-reverse">
        <Button size="lg" variant="outline" className="w-full" onClick={onClose} data-testid="cart-edit-cancel">
          {t('cancel')}
        </Button>
        <Button size="lg" className="w-full" onClick={save} data-testid="cart-edit-save">
          {t('save')}
        </Button>
      </DialogFooter>
    </>
  );
}
