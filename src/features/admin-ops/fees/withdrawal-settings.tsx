'use client';
import { Loader2, RotateCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { browserApi } from '@/lib/api/browser';
import type { WithdrawalSettingsRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';

export const PAYNOW_MODES = ['Enabled', 'Disabled', 'FallbackOnly'] as const;
type PayNowMode = (typeof PAYNOW_MODES)[number];

/** A mode this UI predates falls back to zinc's default. */
export function normaliseMode(m: string): PayNowMode {
  return (PAYNOW_MODES as readonly string[]).includes(m) ? (m as PayNowMode) : 'FallbackOnly';
}

function Draft({ settings }: { settings: WithdrawalSettingsRes }) {
  const t = useTranslations('fees.withdrawalSettings');
  const router = useRouter();
  const uid = useId();
  const seed = () => ({
    card: settings.cardRefundEnabled,
    sweep: settings.sweepEnabled,
    mode: normaliseMode(settings.payNowMode),
  });
  const [draft, setDraft] = useState(seed);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const r = await callApi(
      () =>
        browserApi().vWithdrawalSettingsCreate('1.0', {
          cardRefundEnabled: draft.card,
          payNowMode: draft.mode,
          sweepEnabled: draft.sweep,
        }),
      t('saveError'),
    );
    if (r.ok) toast.info(t('saveSuccess'));
    else {
      toast.error(problemMessage(r.problem));
      // snap back to what is live
      setDraft(seed());
    }
    // re-read the authoritative state either way (a concurrent admin may have raced us)
    router.refresh();
    setSaving(false);
  }

  const row = (id: string, label: string, hint: string, checked: boolean, on: (v: boolean) => void) => (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        <p className="text-muted-foreground text-sm">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={on} className="mt-0.5" data-testid={id.slice(uid.length)} />
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {row(`${uid}w-card-refund`, t('cardRefundLabel'), t('cardRefundHint'), draft.card, v =>
        setDraft(d => ({ ...d, card: v })),
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${uid}paynow`}>{t('payNowLabel')}</Label>
        <Select value={draft.mode} onValueChange={v => setDraft(d => ({ ...d, mode: normaliseMode(v) }))}>
          <SelectTrigger
            id={`${uid}paynow`}
            className="h-11 w-full data-[size=default]:h-11 md:h-9 md:data-[size=default]:h-9 lg:max-w-96"
            data-testid="w-paynow-mode"
          >
            <SelectValue placeholder={t('payNowLabel')}>{t(`modes.${draft.mode}.label`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PAYNOW_MODES.map(m => (
              <SelectItem key={m} value={m}>
                <span className="flex flex-col gap-0.5">
                  <span>{t(`modes.${m}.label`)}</span>
                  <span className="text-muted-foreground text-xs">{t(`modes.${m}.hint`)}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-muted-foreground text-sm">{t(`modes.${draft.mode}.hint`)}</p>
      </div>
      {row(`${uid}w-sweep`, t('sweepLabel'), t('sweepHint'), draft.sweep, v => setDraft(d => ({ ...d, sweep: v })))}
      <Button className="h-11 self-start md:h-9" onClick={save} disabled={saving} data-testid="w-save">
        {saving ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
        {t('save')}
      </Button>
    </div>
  );
}

/** Withdrawal method policy + payout sweep. Save then re-read from the server. */
export function WithdrawalSettings({ settings, failed }: { settings: WithdrawalSettingsRes | null; failed: boolean }) {
  const t = useTranslations('fees.withdrawalSettings');
  const ta = useTranslations('actions');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Card data-testid="withdrawal-settings">
      <CardHeader>
        <CardTitle className="text-lg">{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {settings != null && !failed ? (
          // remount when the server state changes so the draft re-seeds
          <Draft
            key={`${settings.cardRefundEnabled}|${settings.payNowMode}|${settings.sweepEnabled}`}
            settings={settings}
          />
        ) : (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-destructive">{t('loadFailed')}</span>
            <Button
              variant="outline"
              size="sm"
              className="h-11 md:h-8"
              onClick={() => start(() => router.refresh())}
              disabled={pending}
            >
              <RotateCw
                className={pending ? 'animate-spin motion-reduce:animate-none' : undefined}
                aria-hidden="true"
              />
              {ta('retry')}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
