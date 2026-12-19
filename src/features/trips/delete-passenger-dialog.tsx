'use client';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
import type { Passenger } from './model';
import { problemMessage } from '@/lib/api/problem';
import { passengerApi } from './passenger-api';
import { NameChip, NameConfirm } from './name-confirm';
import { STICKY_FOOTER } from './trip-bits';

/** Delete a saved passenger (argon DeletePassengers): irreversible, so type the full name first. */
export function DeletePassengerDialog({ passenger, userId }: { passenger: Passenger; userId: string }) {
  const t = useTranslations('passengers');
  const tn = useTranslations('trips.passengers');
  const tpd = useTranslations('trips.passengerDelete');
  const tb = useTranslations('busy');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const name = passenger.fullName ?? '';
  const valid = typed === name;

  async function remove() {
    if (!valid || submitting) return;
    setSubmitting(true);
    const r = await passengerApi().remove(passenger.id, userId, t('delete.errorToast'));
    setSubmitting(false);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.info(t('delete.successToast', { name }));
    setOpen(false);
    setTyped('');
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={o => {
        if (submitting) return;
        setOpen(o);
        if (!o) setTyped('');
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="bg-danger-soft text-destructive hover:bg-destructive size-11 rounded-xl hover:text-white lg:size-9 lg:rounded-lg"
          aria-label={tn('deleteLabel', { name })}
          data-testid="delete-passenger"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{tpd('title', { name })}</DialogTitle>
          <DialogDescription>{t('delete.subtitle')}</DialogDescription>
        </DialogHeader>
        <Alert>
          <AlertTriangle />
          <AlertTitle>{t('alert.takeNote')}</AlertTitle>
          <AlertDescription>{t('delete.cannotUndo')}</AlertDescription>
        </Alert>
        <p>
          {t('delete.confirmLead')} <NameChip>{name}</NameChip> {t('delete.confirmTrail')}
        </p>
        <NameConfirm name={name} value={typed} onChange={setTyped} hint={t('delete.confirmHint')} onEnter={remove} />
        <DialogFooter className={STICKY_FOOTER}>
          <Button
            size="lg"
            variant="destructive"
            className="w-full"
            onClick={remove}
            loading={submitting}
            loadingLabel={tb('deleting')}
            disabled={!valid}
            data-testid="confirm-delete-passenger"
          >
            {t('delete.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
