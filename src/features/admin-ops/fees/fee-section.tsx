'use client';
import { AlertTriangle, Plus, RotateCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import { AddFeeDialog } from './add-dialog';
import type { FeeType } from './fee';
import type { FeeSectionData } from './load';
import { useDescribeFee } from './use-describe';

/** One fee type: live fee, upcoming queue (multi-select + cancel), add-change dialog. */
export function FeeSection({ type, data }: { type: FeeType; data: FeeSectionData }) {
  const t = useTranslations('fees');
  const tp = useTranslations('adminOps.fees');
  const ta = useTranslations('actions');
  const tb = useTranslations('busy');
  const f = useFormat();
  const describe = useDescribeFee();
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [queueRefreshing, startQueueRefresh] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [picked, setPicked] = useState<Record<string, boolean>>({});

  // prune selections to events still queued (a refresh may have promoted one)
  const queueIds = new Set(data.queue.map(c => c.id));
  const selectedIds = Object.keys(picked).filter(id => picked[id] && queueIds.has(id));
  const selectedCount = selectedIds.length;
  const retry = () => startRefresh(() => router.refresh());
  const retryQueue = () => startQueueRefresh(() => router.refresh());

  async function cancelSelected() {
    if (selectedIds.length === 0 || cancelling) return;
    setCancelling(true);
    let ok = 0;
    let failed = 0;
    for (const id of selectedIds) {
      // sequential: e.g. 404 when an event became effective while selected
      const r = await callApi(() => browserApi().vFeeDelete(id, '1.0'), t('queue.cancelError'));
      if (r.ok) ok += 1;
      else {
        console.error(r.problem);
        failed += 1;
      }
    }
    if (failed === 0) toast.info(t('queue.cancelSuccess', { count: ok }));
    else toast.error(t('queue.cancelPartial', { count: ok, failed }));
    setPicked({});
    setCancelOpen(false);
    setCancelling(false);
    // the live fee too: an event may have become effective meanwhile
    router.refresh();
  }

  const toggle = (id: string, v: boolean) => setPicked(p => ({ ...p, [id]: v }));
  const allSelected = data.queue.length > 0 && selectedCount === data.queue.length;

  return (
    <Card data-testid={`fee-section-${type}`} aria-labelledby={`fee-title-${type}`}>
      <CardHeader className="gap-4 sm:flex sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <CardTitle id={`fee-title-${type}`} className="text-lg">
            {t(`section.${type}.title`)}
          </CardTitle>
          <CardDescription>{t(`section.${type}.description`)}</CardDescription>
          {type === 'Termination' ? (
            <p className="text-muted-foreground text-sm">{t('section.terminationNote')}</p>
          ) : null}
          <p className="text-muted-foreground text-sm">{t('section.hint')}</p>
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
          <div className="flex flex-col sm:items-end" data-testid={`fee-current-${type}`}>
            {data.fee != null ? (
              <>
                <span className="text-2xl font-semibold tabular-nums">{describe(data.fee)}</span>
                <span className="text-muted-foreground text-sm">{t('section.currentLabel')}</span>
              </>
            ) : (
              <div role="alert" className="flex items-center gap-2 text-sm">
                <span className="text-destructive">{t('section.loadFailed')}</span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 md:h-8"
                  onClick={retry}
                  loading={refreshing}
                  loadingLabel={tb('retrying')}
                >
                  <RotateCw aria-hidden="true" />
                  {ta('retry')}
                </Button>
              </div>
            )}
          </div>
          <Button
            variant="outline"
            className="h-11 md:h-9"
            aria-haspopup="dialog"
            onClick={() => setAddOpen(true)}
            data-testid={`fee-add-${type}`}
          >
            <Plus aria-hidden="true" />
            {t('add.trigger')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            {t('queue.title')}
            {data.queue.length > 0 ? (
              <span className="text-muted-foreground ml-2 font-normal tabular-nums">
                {tp('scheduledCount', { count: data.queue.length })}
              </span>
            ) : null}
          </h3>
          {data.queue.length > 1 ? (
            <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
              <Checkbox
                checked={allSelected}
                onCheckedChange={v => setPicked(Object.fromEntries(data.queue.map(c => [c.id, v === true])))}
                aria-label={tp('selectAll')}
                className="size-5 md:size-4"
              />
              <span aria-hidden="true">{tp('selectedCount', { count: selectedCount })}</span>
            </label>
          ) : null}
        </div>
        {data.queueFailed ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-destructive">{t('queue.loadFailed')}</span>
            <Button
              variant="outline"
              size="sm"
              className="h-11 md:h-8"
              onClick={retryQueue}
              loading={queueRefreshing}
              loadingLabel={tb('retrying')}
            >
              {ta('retry')}
            </Button>
          </div>
        ) : data.queue.length === 0 ? (
          <p className="text-muted-foreground rounded-xl border border-dashed p-4 text-sm">{t('queue.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.queue.map(c => (
              <li key={c.id} data-testid="fee-queue-row">
                <label className="has-[:checked]:bg-accent/50 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-3">
                  <Checkbox
                    checked={picked[c.id] === true}
                    onCheckedChange={v => toggle(c.id, v === true)}
                    aria-label={t('queue.selectAria')}
                    className="size-5 md:size-4"
                  />
                  <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-medium tabular-nums">{describe(c)}</span>
                    <span className="text-muted-foreground text-sm tabular-nums">
                      {t('queue.from', { date: f.dateTime(c.effectiveAt) })}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {data.queue.length > 0 ? (
          <Button
            variant="destructive"
            className="h-11 self-start md:h-9"
            disabled={selectedCount === 0 || cancelling}
            aria-haspopup="dialog"
            onClick={() => setCancelOpen(true)}
            data-testid={`fee-cancel-selected-${type}`}
          >
            {t('queue.cancelSelected')}
            {selectedCount > 0 ? <span className="tabular-nums">({selectedCount})</span> : null}
          </Button>
        ) : null}
      </CardContent>

      {addOpen ? <AddFeeDialog type={type} current={data.fee} open onOpenChange={setAddOpen} /> : null}

      <Dialog open={cancelOpen} onOpenChange={o => (cancelling ? undefined : setCancelOpen(o))}>
        <DialogContent data-testid="fee-cancel-dialog">
          <DialogHeader>
            <DialogTitle>{t('queue.cancelTitle')}</DialogTitle>
            <DialogDescription className="sr-only">
              {t('queue.cancelWarning', { count: selectedCount })}
            </DialogDescription>
          </DialogHeader>
          <Alert variant="destructive">
            <AlertTriangle aria-hidden="true" />
            <AlertTitle>{t('queue.cancelWarningTitle')}</AlertTitle>
            <AlertDescription>{t('queue.cancelWarning', { count: selectedCount })}</AlertDescription>
          </Alert>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              className="h-11 md:h-9"
              onClick={() => setCancelOpen(false)}
              disabled={cancelling}
            >
              {ta('close')}
            </Button>
            <Button
              variant="destructive"
              className="h-11 md:h-9"
              onClick={cancelSelected}
              loading={cancelling}
              loadingLabel={tb('cancelling')}
              data-testid="fee-cancel-confirm"
            >
              {t('queue.cancelConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
