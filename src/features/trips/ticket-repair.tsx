'use client';
import { Wrench } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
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
import { FieldError, fieldErrorProps } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bookingApi } from './api';

/**
 * Admin: replace the ticket of a COMPLETED booking, without the Tin machine. zinc audits it (reason
 * `ticket_repair`) and answers 409 `pii_scope_not_applicable` for any other status. Errors stay in the dialog.
 */
export function TicketRepairDialog({ bookingId, className }: { bookingId: string; className?: string }) {
  const t = useTranslations('trips.repair');
  const router = useRouter();
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [bookingNo, setBookingNo] = useState('');
  const [ticketNo, setTicketNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);

  function change(next: boolean) {
    if (busy) return;
    if (!next) {
      setFile(null);
      setBookingNo('');
      setTicketNo('');
      setError('');
      setTried(false);
    }
    setOpen(next);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (busy || !file) return;
    setBusy(true);
    setError('');
    const r = await bookingApi().repairTicket(bookingId, { file, bookingNo, ticketNo }, t('error'));
    setBusy(false);
    if (!r.ok) {
      setError(
        r.problem.code === 'pii_scope_not_applicable' || r.problem.code === 'invalid_booking_operation'
          ? t('notApplicable')
          : t('error'),
      );
      return;
    }
    toast.info(t('done'));
    change(false);
    router.refresh();
  }

  const fileError = tried && !file ? t('fileRequired') : undefined;
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="outline" className={className} data-testid="repair-ticket">
          <Wrench aria-hidden="true" />
          {t('trigger')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('body')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-file`}>{t('ticketPdf')}</Label>
            <Input
              id={`${ids}-file`}
              type="file"
              accept="application/pdf"
              className="h-auto py-2"
              onChange={e => setFile(e.target.files?.[0] ?? null)}
              {...fieldErrorProps(`${ids}-file-err`, fileError)}
            />
            <div className="min-h-5">
              <FieldError id={`${ids}-file-err`}>{fileError}</FieldError>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-bn`}>{t('bookingNo')}</Label>
            <Input
              id={`${ids}-bn`}
              className="h-11"
              autoComplete="off"
              value={bookingNo}
              onChange={e => setBookingNo(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-tn`}>{t('ticketNo')}</Label>
            <Input
              id={`${ids}-tn`}
              className="h-11"
              autoComplete="off"
              value={ticketNo}
              onChange={e => setTicketNo(e.target.value)}
            />
          </div>
          {error ? (
            <p role="alert" className="text-destructive text-sm font-medium">
              {error}
            </p>
          ) : null}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => change(false)} disabled={busy}>
              {t('cancel')}
            </Button>
            <Button type="submit" className="h-11" loading={busy} loadingLabel={t('submitting')}>
              {t('submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
