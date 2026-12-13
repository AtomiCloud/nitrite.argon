'use client';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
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
import { browserApi } from '@/lib/api/browser';
import type { PassengerPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { NameChip, NameConfirm } from './name-confirm';
import { STICKY_FOOTER } from './trip-bits';

/** Delete a saved passenger (argon DeletePassengers): irreversible, so type the full name first. */
export function DeletePassengerDialog({ passenger, userId }: { passenger: PassengerPrincipalRes; userId: string }) {
  const t = useTranslations('passengers');
  const tn = useTranslations('trips.passengers');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const name = passenger.fullName ?? '';
  const valid = typed === name;

  async function remove() {
    if (!valid || submitting) return;
    setSubmitting(true);
    const r = await callApi(
      () => browserApi().vPassengerDelete(passenger.id, '1.0', { userId }),
      t('delete.errorToast'),
    );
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
          className="text-destructive hover:text-destructive size-11"
          aria-label={tn('deleteLabel', { name })}
          data-testid="delete-passenger"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('delete.title')}</DialogTitle>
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
            disabled={submitting || !valid}
            data-testid="confirm-delete-passenger"
          >
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {t('delete.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
