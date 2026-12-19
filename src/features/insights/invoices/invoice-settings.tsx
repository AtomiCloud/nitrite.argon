'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { DataTable } from '@/components/data/data-table';
import { StatusBadge } from '@/components/data/status-badge';
import { useFormat } from '@/hooks/use-format';
import { formatSignedMoney } from '@/components/data/money-format';
import * as api from './invoice-api';
import * as invoice from './invoices';
import type { InvoiceController } from './use-invoices';
import { Button, Field, Hint, Kpis, Problems, Section, selectClass } from './invoice-ui';

export function InvoiceSettings({
  c,
  today,
}: {
  c: InvoiceController;
  today: { year: number; month: number; day: number };
}) {
  const t = useTranslations('invoices');
  const tb = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();
  const halves = invoice.settingsHalves(c.settings);
  const [terms, setTerms] = useState(() => invoice.settingsFormFrom(halves.terms));
  const [partner, setPartner] = useState(() => invoice.partnerFormFrom(halves.partners));
  const [seeded, setSeeded] = useState(c.settings !== null);
  const [savingTerms, setSavingTerms] = useState(false);
  const [savingPartner, setSavingPartner] = useState(false);
  const [fare, setFare] = useState(invoice.emptyKtmbFareForm);
  const [savingFare, setSavingFare] = useState(false);
  const [reloadingFares, setReloadingFares] = useState(false);
  const [historyNow, setHistoryNow] = useState(() => new Date());

  // Only the first successful settings load seeds drafts. Changing months or
  // re-gathering figures must preserve work already typed in these forms.
  if (!seeded && c.settings !== null) {
    setSeeded(true);
    setTerms(invoice.settingsFormFrom(halves.terms));
    setPartner(invoice.partnerFormFrom(halves.partners));
  }

  const termsProblems = invoice.settingsErrors(terms.form, today);
  const partnerProblems = invoice.partnerErrors(partner.form, today);
  const fareProblems = invoice.ktmbFareErrors(fare);
  const current = c.settings?.current ?? c.settings?.currentSettings;
  const partners = c.settings?.current?.partners ?? c.settings?.currentPartners ?? [];
  const history = invoice.ktmbFareHistory(c.fareRows, historyNow);
  const disabled = c.busy || c.issueOpen || savingTerms || savingPartner || savingFare;
  const fm = (value: number) => formatSignedMoney(value, f.locale);
  const rm = (value: number) => formatSignedMoney(value, f.locale, { currency: 'MYR' });

  async function reseed() {
    const result = await c.refreshSettings();
    if (result) {
      const next = invoice.settingsHalves(result);
      setTerms(invoice.settingsFormFrom(next.terms));
      setPartner(invoice.partnerFormFrom(next.partners));
      setSeeded(true);
    }
    router.refresh();
  }

  async function reloadFares() {
    if (reloadingFares) return;
    setReloadingFares(true);
    try {
      await c.loadFares();
      setHistoryNow(new Date());
    } finally {
      setReloadingFares(false);
    }
  }

  async function submitTerms() {
    if (disabled || termsProblems.length) return;
    setSavingTerms(true);
    c.setConfigurationBusy(true);
    try {
      const result = await c.call(ctx =>
        api.setSettings(ctx, invoice.assembleSettingsRequest(terms.form), t('settings.errors.saveTerms')),
      );
      if (result) {
        toast.success(t('settings.savedTerms'));
        await reseed();
      }
    } finally {
      setSavingTerms(false);
      c.setConfigurationBusy(false);
    }
  }

  async function submitPartner() {
    if (disabled || partnerProblems.length) return;
    setSavingPartner(true);
    c.setConfigurationBusy(true);
    try {
      const result = await c.call(ctx =>
        api.setPartner(ctx, invoice.assemblePartnerRequest(partner.form), t('settings.errors.savePartner')),
      );
      if (result) {
        toast.success(t('settings.savedPartner'));
        await reseed();
      }
    } finally {
      setSavingPartner(false);
      c.setConfigurationBusy(false);
    }
  }

  async function submitFare() {
    if (disabled || fareProblems.length) return;
    setSavingFare(true);
    c.setConfigurationBusy(true);
    try {
      let success = true;
      for (const req of invoice.assembleKtmbFareRequests(fare)) {
        const result = await c.call(ctx => api.setKtmbFare(ctx, req, t('fare.errors.save')));
        if (!result) {
          success = false;
          break;
        }
      }
      await c.loadFares();
      setHistoryNow(new Date());
      if (success) {
        toast.success(t('fare.saved'));
        setFare(invoice.emptyKtmbFareForm());
      }
      // Preserve manual figures after either complete or partial fare writes.
      await c.load(true);
      router.refresh();
    } finally {
      setSavingFare(false);
      c.setConfigurationBusy(false);
    }
  }

  function editPartner(p: invoice.InvoicePartnerRes, position: number) {
    setPartner({ suggested: false, form: { ...p, active: true, position, effectiveDate: '' } });
  }

  return (
    <>
      <Section id="ktmb-fare" title={t('fare.title')} description={t('fare.description')}>
        <div className="flex items-center gap-1">
          <h3 className="text-sm font-bold">{t('fare.history')}</h3>
          <Hint text={t('fare.supersededHint')} />
        </div>
        {c.errors.fares ? (
          <div role="alert" className="text-destructive space-y-2 text-sm">
            <p>{c.errors.fares}</p>
            <Button
              variant="outline"
              loading={reloadingFares}
              loadingLabel={tb('refreshing')}
              onClick={() => void reloadFares()}
            >
              {t('reload')}
            </Button>
          </div>
        ) : history.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('fare.historyEmpty')}</p>
        ) : (
          <DataTable
            rows={history}
            rowKey={r => r.id}
            columns={[
              {
                key: 'direction',
                header: t('fare.colDirection'),
                cell: r => t(`routes.${invoice.routeKeyOf(r.direction)}`),
              },
              { key: 'cost', header: t('fare.colFare'), align: 'right', cell: r => rm(r.cost) },
              { key: 'effective', header: t('fare.colEffective'), cell: r => f.dateTime(r.effectiveAt) },
              { key: 'created', header: t('fare.colEntered'), cell: r => f.dateTime(r.createdAt) },
              {
                key: 'status',
                header: t('fare.colStatus'),
                cell: r => (
                  <StatusBadge tone={r.status === 'current' ? 'success' : r.status === 'upcoming' ? 'info' : 'neutral'}>
                    {t(`fare.status.${r.status}`)}
                  </StatusBadge>
                ),
              },
            ]}
          />
        )}
        <form
          className="space-y-4 border-t pt-5"
          onSubmit={e => {
            e.preventDefault();
            void submitFare();
          }}
        >
          <h3 className="text-sm font-bold">{t('fare.newFare')}</h3>
          <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="fare-direction">{t('fare.direction')}</Label>
              <select
                id="fare-direction"
                className={selectClass}
                value={fare.direction}
                onChange={e => setFare({ ...fare, direction: e.target.value as invoice.KtmbFareDirection })}
              >
                {invoice.KTMB_FARE_DIRECTIONS.map(d => (
                  <option key={d} value={d}>
                    {t(`fare.directions.${d}`)}
                  </option>
                ))}
              </select>
            </div>
            <Field
              id="fare-cost"
              label={t('fare.cost')}
              type="number"
              step="0.01"
              min={0}
              max={invoice.KTMB_FARE_MAX}
              value={fare.cost}
              onChange={cost => setFare({ ...fare, cost })}
            />
            <Field
              id="fare-effective"
              label={t('fare.effective')}
              hint={t('fare.effectiveHint')}
              placeholder={t('settings.effectiveNow')}
              value={fare.effectiveDate}
              onChange={effectiveDate => setFare({ ...fare, effectiveDate })}
            />
          </fieldset>
          <p className="text-muted-foreground text-xs leading-relaxed">{t('fare.backdateNote')}</p>
          {String(fare.cost).trim() !== '' && <Problems reasons={fareProblems} />}
          <Button
            type="submit"
            disabled={disabled || fareProblems.length > 0}
            loading={savingFare}
            loadingLabel={tb('saving')}
          >
            {t('fare.submit')}
          </Button>
        </form>
      </Section>

      <Section id="invoice-settings" title={t('settings.title')} description={t('settings.description')}>
        {c.errors.settings && (
          <p role="alert" className="text-destructive text-sm">
            {c.errors.settings}
          </p>
        )}
        <h3 className="text-sm font-bold">{t('settings.current')}</h3>
        {current ? (
          <Kpis
            items={[
              [t('settings.share'), `${f.number(current.marketingSharePct)}%`],
              [t('settings.infrastructure'), fm(current.infrastructure)],
              [t('settings.recoveryPerBoost'), fm(current.recoveryPerBoost)],
              [t('settings.recoveryPerTicket'), fm(current.recoveryPerTicket)],
            ]}
          />
        ) : (
          <p className="text-destructive text-sm">{t('settings.notConfigured')}</p>
        )}
        {current && !partners.length && <p className="text-destructive text-sm">{t('settings.noPartnerYet')}</p>}
        {partners.length > 0 && (
          <DataTable
            rows={partners}
            rowKey={p => p.suffix}
            columns={[
              { key: 'suffix', header: t('settings.suffix'), cell: p => p.suffix },
              { key: 'name', header: t('settings.name'), cell: p => p.name },
              {
                key: 'rounding',
                header: t('settings.rounding'),
                cell: p => t(`settings.roundingOptions.${p.roundingPreference}`),
              },
              {
                key: 'edit',
                header: t('settings.editPartner'),
                align: 'right',
                cell: p => (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={() => editPartner(p, partners.indexOf(p))}
                  >
                    {t('settings.editPartner')}
                  </Button>
                ),
              },
            ]}
          />
        )}
        {c.settings && (c.settings.upcoming.length > 0 || c.settings.upcomingPartners.length > 0) && (
          <div className="space-y-2 border-t pt-5">
            <h3 className="text-sm font-bold">{t('settings.upcoming')}</h3>
            <ul className="list-disc space-y-2 pl-5 text-sm">
              {c.settings.upcoming.map(u => (
                <li key={u.id}>
                  {t('settings.upcomingTerms', {
                    at: f.dateTime(u.effectiveAt),
                    share: f.number(u.marketingSharePct),
                    infrastructure: fm(u.infrastructure),
                  })}
                </li>
              ))}
              {c.settings.upcomingPartners.map(u => (
                <li key={u.id}>
                  {t(u.active ? 'settings.upcomingPartner' : 'settings.upcomingRetire', {
                    at: f.dateTime(u.effectiveAt),
                    suffix: u.suffix,
                    name: u.name,
                  })}
                </li>
              ))}
            </ul>
          </div>
        )}

        <form
          className="space-y-4 border-t pt-5"
          onSubmit={e => {
            e.preventDefault();
            void submitTerms();
          }}
        >
          <h3 className="text-sm font-bold">{t('settings.newTerms')}</h3>
          {terms.suggested && <p className="text-muted-foreground text-xs">{t('settings.suggestedTerms')}</p>}
          <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {(['marketingSharePct', 'infrastructure', 'recoveryPerBoost', 'recoveryPerTicket'] as const).map(
              (key, index) => (
                <Field
                  key={key}
                  id={['set-share', 'set-infra', 'set-boost', 'set-ticket'][index]}
                  label={t(`settings.${['share', 'infrastructure', 'recoveryPerBoost', 'recoveryPerTicket'][index]}`)}
                  type="number"
                  step="0.01"
                  min={0}
                  max={key === 'marketingSharePct' ? 100 : undefined}
                  value={terms.form[key]}
                  onChange={value => setTerms({ ...terms, form: { ...terms.form, [key]: value } })}
                />
              ),
            )}
            <Field
              id="set-effective"
              label={t('settings.effective')}
              hint={t('settings.effectiveHint')}
              placeholder={t('settings.effectiveNow')}
              value={terms.form.effectiveDate}
              onChange={effectiveDate => setTerms({ ...terms, form: { ...terms.form, effectiveDate } })}
            />
          </fieldset>
          <Problems reasons={termsProblems} />
          <Button
            type="submit"
            disabled={disabled || termsProblems.length > 0}
            loading={savingTerms}
            loadingLabel={tb('saving')}
          >
            {t('settings.submitTerms')}
          </Button>
        </form>

        <form
          className="space-y-4 border-t pt-5"
          onSubmit={e => {
            e.preventDefault();
            void submitPartner();
          }}
        >
          <h3 className="text-sm font-bold">
            {t(
              invoice.partnerExists(halves.partners, partner.form.suffix)
                ? 'settings.updatePartner'
                : 'settings.addPartner',
            )}
          </h3>
          {partner.suggested && <p className="text-muted-foreground text-xs">{t('settings.suggestedPartner')}</p>}
          <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Field
              id="par-suffix"
              label={t('settings.suffix')}
              hint={t('settings.suffixHint')}
              maxLength={8}
              value={partner.form.suffix}
              onChange={suffix => setPartner({ ...partner, form: { ...partner.form, suffix } })}
            />
            <Field
              id="par-name"
              label={t('settings.name')}
              maxLength={128}
              value={partner.form.name}
              onChange={name => setPartner({ ...partner, form: { ...partner.form, name } })}
            />
            <div className="space-y-2">
              <div className="flex items-center gap-1">
                <Label htmlFor="par-rounding">{t('settings.rounding')}</Label>
                <Hint text={t('settings.roundingHint')} />
              </div>
              <select
                id="par-rounding"
                className={selectClass}
                value={partner.form.roundingPreference}
                onChange={e =>
                  setPartner({ ...partner, form: { ...partner.form, roundingPreference: e.target.value } })
                }
              >
                {invoice.ROUNDING_PREFERENCES.map(r => (
                  <option key={r} value={r}>
                    {t(`settings.roundingOptions.${r}`)}
                  </option>
                ))}
              </select>
            </div>
            <Field
              id="par-position"
              label={t('settings.position')}
              hint={t('settings.positionHint')}
              type="number"
              step={1}
              min={0}
              value={partner.form.position}
              onChange={position => setPartner({ ...partner, form: { ...partner.form, position } })}
            />
            <Field
              id="par-effective"
              label={t('settings.effective')}
              placeholder={t('settings.effectiveNow')}
              value={partner.form.effectiveDate}
              onChange={effectiveDate => setPartner({ ...partner, form: { ...partner.form, effectiveDate } })}
            />
            <div className="flex items-center gap-2 sm:col-span-2 xl:col-span-5">
              <input
                id="par-active"
                type="checkbox"
                className="size-4"
                checked={partner.form.active}
                onChange={e => setPartner({ ...partner, form: { ...partner.form, active: e.target.checked } })}
              />
              <Label htmlFor="par-active">{t('settings.active')}</Label>
              <Hint text={t('settings.activeHint')} />
            </div>
          </fieldset>
          <Problems reasons={partnerProblems} />
          <Button
            type="submit"
            variant={partner.form.active ? 'default' : 'destructive'}
            disabled={disabled || partnerProblems.length > 0}
            loading={savingPartner}
            loadingLabel={tb(partner.form.active ? 'saving' : 'retiring')}
          >
            {t(partner.form.active ? 'settings.submitPartner' : 'settings.submitRetire')}
          </Button>
        </form>
      </Section>
    </>
  );
}
