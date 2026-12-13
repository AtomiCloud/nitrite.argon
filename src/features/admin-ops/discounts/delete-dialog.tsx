'use client';
import { Loader2, Trash2 } from 'lucide-react';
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
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage } from '@/lib/api/problem';
import type { DiscountPrincipalRes } from '@/lib/api/core/data-contracts';
import { canDelete } from './logic';

/** Irreversible: the admin must type the discount name before the button enables. */
export function DeleteDiscountDialog({ discount }: { discount: DiscountPrincipalRes }) {
  const t = useTranslations('discounts.delete');
  const to = useTranslations('adminOps.discounts');
  const tf = useTranslations('fields');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const id = useId();
  const name = discount.record.name ?? '';
  const valid = canDelete(typed, name);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vDiscountDelete(discount.id, '1.0'), t('deleteError'));
    setBusy(false);
    if (r.ok) {
      toast.info(to('deletedToast', { name }));
      setOpen(false);
      router.refresh();
    } else {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={o => {
        setOpen(o);
        if (!o) setTyped('');
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="text-destructive size-11 md:size-10"
          aria-label={to('remove', { name })}
          data-testid="discount-delete"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('intro')}</DialogDescription>
          </DialogHeader>
          <Alert variant="destructive">
            <AlertTitle>{t('takeNote')}</AlertTitle>
            <AlertDescription>{t('noteBody')}</AlertDescription>
          </Alert>
          <p className="text-sm">
            {t('confirmPrefix')} <code className="bg-muted rounded px-1.5 py-0.5 font-mono font-semibold">{name}</code>{' '}
            {t('confirmSuffix')}
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
              {to('confirmField')}
            </label>
            <Input
              id={id}
              className="h-11"
              autoComplete="off"
              placeholder={tf('name')}
              value={typed}
              onChange={e => setTyped(e.target.value)}
              aria-describedby={`${id}-hint`}
              data-testid="discount-delete-confirm"
            />
            <p id={`${id}-hint`} className={valid ? 'sr-only' : 'text-destructive text-sm'}>
              {t('typeNameHint')}
            </p>
          </div>
          <Button
            type="submit"
            variant="destructive"
            className="h-11"
            disabled={!valid || busy}
            data-testid="discount-delete-submit"
          >
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {busy ? to('deleting') : t('trigger')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
