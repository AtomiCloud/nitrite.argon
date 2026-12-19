'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { MilestonePrincipalRes } from '@/lib/api/core/data-contracts';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage } from '@/lib/api/problem';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { DateField } from '../date-field';

export function Milestones({ rows, today }: { rows: MilestonePrincipalRes[]; today: string }) {
  const t = useTranslations('stats.milestone');
  const a = useTranslations('actions');
  const tb = useTranslations('busy');
  const router = useRouter();
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(today);
  const [armed, setArmed] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const busy = adding || removing !== null;
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || label.trim().length > 256 || !date || busy) return;
    setAdding(true);
    const r = await callApi(() => browserApi().vMilestoneCreate('1', { date, label: label.trim() }), t('createFailed'));
    if (r.ok) {
      toast.success(t('created'));
      setLabel('');
      router.refresh();
    } else toast.error(problemMessage(r.problem));
    setAdding(false);
  }
  async function remove(id: string) {
    if (busy) return;
    if (armed !== id) {
      setArmed(id);
      return;
    }
    setRemoving(id);
    const r = await callApi(() => browserApi().vMilestoneDelete(id, '1'), t('deleteFailed'));
    if (r.ok) {
      toast.success(t('deleted'));
      setArmed(null);
      router.refresh();
    } else toast.error(problemMessage(r.problem));
    setRemoving(null);
  }
  return (
    <Dialog onOpenChange={() => setArmed(null)}>
      <DialogTrigger asChild>
        <Button className="min-h-11" variant="outline">
          {t('manage')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto [&>button]:min-h-11 [&>button]:min-w-11">
        <DialogHeader>
          <DialogTitle>{t('manage')}</DialogTitle>
          <DialogDescription>{t('hint')}</DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {rows.length ? (
            rows.map(m => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{m.label}</p>
                  <p className="text-muted-foreground text-xs">{m.date}</p>
                </div>
                <Button
                  className="min-h-11"
                  variant={armed === m.id ? 'destructive' : 'outline'}
                  disabled={busy}
                  loading={removing === m.id}
                  loadingLabel={tb('deleting')}
                  onClick={() => remove(m.id)}
                >
                  {armed === m.id ? t('confirmDelete') : a('delete')}
                </Button>
              </li>
            ))
          ) : (
            <li className="text-muted-foreground py-4 text-sm">{t('empty')}</li>
          )}
        </ul>
        <form onSubmit={add} className="grid gap-4 border-t pt-4">
          <label className="space-y-2 text-sm">
            {t('labelPlaceholder')}
            <Input
              aria-label={t('labelPlaceholder')}
              required
              maxLength={256}
              value={label}
              onChange={e => setLabel(e.target.value)}
            />
          </label>
          <DateField label={t('date')} value={date} onChange={setDate} />
          <Button
            className="min-h-11"
            disabled={busy || !label.trim()}
            loading={adding}
            loadingLabel={tb('adding')}
            type="submit"
          >
            {t('add')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
