'use client';
import { QrCode, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { problemMessage } from '@/lib/api/problem';
import { Field } from '@/features/purchase/passenger-fields';
import { payNowApi, type PayNowPort } from './api';
import type { PayNowProfile } from './model';
import { formatPhone, validateProfile, type ProfileErrors } from './profile';

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; profile: PayNowProfile | null };

/**
 * The PayNow step of a payment: how it works, and where refunds go. PayNow is paid up front, so the money for a seat we
 * cannot get is sent back by PayNow transfer: the customer says to which name and number once, and can change it.
 * The page is told (onProfile) whether the details are saved, and only then offers to pay.
 */
export function PayNowPanel({
  userId,
  onProfile,
  refreshKey = 0,
  port: portOverride,
}: {
  userId: string;
  /** the saved details, or null while there are none (or while they load) */
  onProfile: (profile: PayNowProfile | null) => void;
  /** bumped when zinc says details are missing: they are read again */
  refreshKey?: number;
  port?: PayNowPort;
}) {
  const t = useTranslations('paynow.panel');
  const ids = useId();
  const port = useMemo(() => portOverride ?? payNowApi(), [portOverride]);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saving, setSaving] = useState(false);
  const failure = t('loadFailed');
  const report = useRef(onProfile);
  useEffect(() => {
    report.current = onProfile;
  });

  useEffect(() => {
    let live = true;
    void port.getProfile(userId, failure).then(r => {
      if (!live) return;
      if (r.ok) {
        setLoad({ status: 'ready', profile: r.data });
        report.current(r.data);
      } else {
        setLoad({ status: 'error', message: problemMessage(r.problem) });
        report.current(null);
      }
    });
    return () => {
      live = false;
    };
  }, [port, userId, failure, refreshKey, attempt]);

  async function save() {
    if (saving) return;
    const v = validateProfile(name, phone);
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    const r = await port.saveProfile(userId, v.profile, t('saveFailed'));
    setSaving(false);
    if (!r.ok) {
      toast.error(problemMessage(r.problem));
      return;
    }
    setLoad({ status: 'ready', profile: r.data });
    setEditing(false);
    report.current(r.data);
    toast.success(t('saved'));
  }

  const profile = load.status === 'ready' ? load.profile : null;
  const showForm = load.status === 'ready' && (profile == null || editing);

  return (
    <section className="surface flex flex-col gap-4 p-5" aria-labelledby={`${ids}-h`} data-testid="paynow-panel">
      <div className="flex items-start gap-3">
        <QrCode className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={`${ids}-h`} className="text-lg leading-tight font-extrabold">
            {t('title')}
          </h2>
          <p className="text-muted-foreground text-sm">{t('intro')}</p>
        </div>
      </div>

      {load.status === 'loading' ? (
        <p className="text-muted-foreground text-sm" role="status" data-testid="paynow-loading">
          {t('loading')}
        </p>
      ) : null}

      {load.status === 'error' ? (
        <div role="alert" className="flex flex-col gap-2 text-sm" data-testid="paynow-load-error">
          <p className="text-destructive font-medium">{load.message}</p>
          <Button size="sm" variant="outline" className="w-fit" onClick={() => setAttempt(n => n + 1)}>
            {t('retry')}
          </Button>
        </div>
      ) : null}

      {load.status === 'ready' && profile != null && !editing ? (
        <div
          className="bg-secondary flex items-start justify-between gap-3 rounded-2xl p-3"
          data-testid="paynow-profile"
        >
          <div className="flex min-w-0 items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 text-sm">
              <span className="text-muted-foreground block text-xs">{t('refundTo')}</span>
              <span className="block font-semibold break-words" data-testid="paynow-profile-name">
                {profile.legalName}
              </span>
              <span className="tabular block" data-testid="paynow-profile-phone">
                {formatPhone(profile.phone)}
              </span>
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            data-testid="paynow-edit"
            onClick={() => {
              setName(profile.legalName);
              setPhone(profile.phone);
              setErrors({});
              setEditing(true);
              // paying waits for the edit: the old details must not be used while new ones are being typed
              report.current(null);
            }}
          >
            {t('edit')}
          </Button>
        </div>
      ) : null}

      {showForm ? (
        <form
          className="flex flex-col gap-4"
          noValidate
          data-testid="paynow-form"
          onSubmit={e => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-bold">{t('detailsTitle')}</h3>
            <p className="text-muted-foreground text-sm">{t('detailsBody')}</p>
          </div>
          <Field
            id={`${ids}-name`}
            label={t('legalName')}
            hint={t('legalNameHint')}
            error={errors.legalName ? t('legalNameError') : undefined}
          >
            <Input
              id={`${ids}-name`}
              autoComplete="name"
              autoCapitalize="words"
              value={name}
              onChange={e => setName(e.target.value)}
              aria-invalid={errors.legalName ? true : undefined}
              aria-describedby={errors.legalName ? `${ids}-name-err` : `${ids}-name-hint`}
              className="h-12 text-base"
              data-testid="paynow-name"
            />
          </Field>
          <Field
            id={`${ids}-phone`}
            label={t('phone')}
            hint={t('phoneHint')}
            error={errors.phone ? t('phoneError') : undefined}
          >
            <Input
              id={`${ids}-phone`}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? `${ids}-phone-err` : `${ids}-phone-hint`}
              className="h-12 text-base"
              data-testid="paynow-phone"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" loading={saving} data-testid="paynow-save">
              {saving ? t('saving') : t('save')}
            </Button>
            {profile != null ? (
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  report.current(profile);
                }}
              >
                {t('cancel')}
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}
    </section>
  );
}
