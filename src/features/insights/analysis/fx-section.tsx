'use client';
import { useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { KtmbFxRes } from '@/lib/api/core/data-contracts';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage, type ApiResult } from '@/lib/api/problem';
import { formatDateTime } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { Section, RetryProblem } from '../stats/ui';
import { ktmbFxDraftToReq, validateKtmbFxDraft, type KtmbFxDraftErrors } from './ktmb-fx';

function nextMinute() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset() + 1, 0, 0);
  return d.toISOString().slice(0, 16);
}
export function FxSection({ result }: { result: ApiResult<KtmbFxRes> }) {
  const t = useTranslations('admin.costs.ktmbFx');
  const tc = useTranslations('calendar');
  const tb = useTranslations('busy');
  const effectiveId = useId();
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ rate: '', effectiveAt: '' });
  const [errors, setErrors] = useState<KtmbFxDraftErrors>({});
  const [busy, setBusy] = useState(false);
  const [retrying, startRetry] = useTransition();
  const [min, setMin] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateKtmbFxDraft(draft);
    setErrors(err);
    if (Object.keys(err).length || busy) return;
    const body = ktmbFxDraftToReq(draft);
    setBusy(true);
    const r = await callApi(() => browserApi().vBookingKtmbFxCreate('1', body), t('saveError'));
    if (r.ok) {
      toast.success(
        body.effectiveAt
          ? t('scheduledSuccess', { date: formatDateTime(r.data.effectiveAt, locale) })
          : t('saveSuccess'),
      );
      setOpen(false);
      router.refresh();
    } else toast.error(problemMessage(r.problem));
    setBusy(false);
  }
  return (
    <Section title={t('title')} description={t('description')}>
      {!result.ok ? (
        <RetryProblem problem={result.problem} retry={() => startRetry(() => router.refresh())} pending={retrying} />
      ) : (
        <>
          <div className="surface flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="text-muted-foreground text-xs">{t('currentTitle')}</p>
              <p className="mt-2 text-xl font-semibold">
                {result.data.current ? t('rateValue', { rate: String(result.data.current.rate) }) : t('notConfigured')}
              </p>
              {result.data.current && (
                <p className="text-muted-foreground mt-1 text-xs">
                  {t('effectiveSince', { date: formatDateTime(result.data.current.effectiveAt, locale) })}
                </p>
              )}
            </div>
            <Dialog
              open={open}
              onOpenChange={value => {
                setOpen(value);
                if (value) {
                  setDraft({ rate: result.data.current ? String(result.data.current.rate) : '', effectiveAt: '' });
                  setErrors({});
                  setMin(nextMinute());
                }
              }}
            >
              <DialogTrigger asChild>
                <Button className="min-h-11" variant="outline">
                  {t('addTrigger')}
                </Button>
              </DialogTrigger>
              <DialogContent className="[&>button]:min-h-11 [&>button]:min-w-11">
                <DialogHeader>
                  <DialogTitle>{t('addTitle')}</DialogTitle>
                  <DialogDescription>{t('addIntro')}</DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                  <label className="space-y-2 text-sm">
                    {t('rateLabel')}
                    <Input
                      inputMode="decimal"
                      aria-invalid={!!errors.rate}
                      value={draft.rate}
                      placeholder={t('ratePlaceholder')}
                      onChange={e => setDraft(d => ({ ...d, rate: e.target.value }))}
                    />
                    {errors.rate && (
                      <p role="alert" className="text-destructive">
                        {t(errors.rate)}
                      </p>
                    )}
                  </label>
                  <div className="space-y-2 text-sm">
                    <label id={`${effectiveId}-label`} htmlFor={effectiveId}>
                      {t('effectiveFrom')}
                    </label>
                    <DateTimePicker
                      id={effectiveId}
                      labelId={`${effectiveId}-label`}
                      min={min}
                      placeholder={tc('pickDate')}
                      timeLabel={tc('time')}
                      aria-invalid={!!errors.effectiveAt}
                      value={draft.effectiveAt}
                      onChange={effectiveAt => setDraft(d => ({ ...d, effectiveAt }))}
                    />
                    <span className="text-muted-foreground text-xs">{t('effectiveHint')}</span>
                    {errors.effectiveAt && (
                      <p role="alert" className="text-destructive">
                        {t(errors.effectiveAt)}
                      </p>
                    )}
                  </div>
                  <Button className="min-h-11" loading={busy} loadingLabel={tb('saving')} type="submit">
                    {t('save')}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
          <DataTable
            rows={result.data.recent}
            rowKey={r => r.createdAt}
            caption={t('recentTitle')}
            empty={<EmptyState title={t('recentEmpty')} />}
            columns={[
              { key: 'rate', header: t('rateLabel'), cell: r => t('rateValue', { rate: String(r.rate) }) },
              { key: 'date', header: t('effectiveFrom'), cell: r => formatDateTime(r.effectiveAt, locale) },
            ]}
          />
        </>
      )}
    </Section>
  );
}
