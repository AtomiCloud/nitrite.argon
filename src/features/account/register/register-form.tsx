'use client';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState, useTransition } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage } from '@/lib/api/problem';
import { track } from '@/lib/analytics';
import { canAcceptTerms } from '../marketing-consent';
import { startNavProgress } from '@/lib/loading';
import { signInAgain } from '../sign-in-again';
import { createAccount } from './actions';
import { USERNAME_ERROR_KEY, usernameErrors } from './username';
import { BrandLoader } from '@/components/brand/brand-loader';

/** Wait this long after the last keystroke before asking zinc if a name is taken. */
export const EXISTS_DEBOUNCE_MS = 350;

type Availability =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'free' }
  | { state: 'taken' }
  | { state: 'failed'; message: string };

/**
 * First-login onboarding (Mobbin refs: Slack / Pi single-field cards). Port of
 * argon's /register: validate locally, check availability (debounced here,
 * argon re-called on every key), require the Terms + Privacy boxes, then create.
 * The marketing box is separate and optional: unticked by default, never gates submit.
 */
export function RegisterForm({ identity }: { identity: string | null }) {
  const t = useTranslations('auth');
  const ta = useTranslations('actions');
  const tr = useTranslations('accountPages.register');
  const router = useRouter();
  const id = useId();

  const [name, setName] = useState('');
  const [typed, setTyped] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [checked, setChecked] = useState<{
    name: string;
    result: Exclude<Availability, { state: 'idle' | 'checking' }>;
  } | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();

  const errors = usernameErrors(name);
  const valid = errors.length === 0;

  // availability is derived: no result for THIS name yet = still checking
  const availability: Availability = !valid
    ? { state: 'idle' }
    : checked?.name === name
      ? checked.result
      : { state: 'checking' };

  useEffect(() => {
    if (!valid) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const r = await callApi(() => browserApi().vUserExistDetail(name, '1'), t('existError'));
      if (stale) return;
      if (r.ok) setChecked({ name, result: { state: r.data.exists ? 'taken' : 'free' } });
      else if (r.problem.status === 401) signInAgain('/register');
      else setChecked({ name, result: { state: 'failed', message: problemMessage(r.problem) } });
    }, EXISTS_DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [name, valid, t]);

  const canSubmit =
    valid &&
    availability.state !== 'taken' &&
    availability.state !== 'checking' &&
    canAcceptTerms(acceptTerms, acceptPrivacy);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    setCreateError(null);
    startSubmit(async () => {
      track('Sign Up');
      const r = await createAccount(name, marketing);
      if (r.ok) {
        startNavProgress();
        router.replace('/');
        router.refresh();
      } else if (r.reason === 'unauthorized') {
        signInAgain('/register');
      } else if (r.reason === 'invalid') {
        setTyped(true);
      } else {
        setCreateError(problemMessage(r.problem));
        if (r.problem.status === 409) setChecked({ name, result: { state: 'taken' } });
      }
    });
  }

  const nameId = `${id}-name`;
  const statusId = `${id}-status`;
  const firstError = errors[0];
  const showError = typed && firstError != null;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor={nameId} className="text-sm font-medium">
          {t('usernameLabel')}
        </Label>
        <div className="relative">
          <Input
            id={nameId}
            name="username"
            value={name}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            placeholder={t('usernamePlaceholder')}
            aria-invalid={showError || availability.state === 'taken'}
            aria-describedby={statusId}
            className="h-12 pr-11 text-base"
            onChange={e => {
              setName(e.target.value.trim());
              setTyped(true);
              setCreateError(null);
            }}
          />
          <span className="absolute inset-y-0 right-3 flex items-center" aria-hidden="true">
            {availability.state === 'checking' ? (
              <BrandLoader className="text-muted-foreground size-5" />
            ) : availability.state === 'free' ? (
              <CheckCircle2 className="text-success size-5" />
            ) : availability.state === 'taken' ? (
              <XCircle className="text-destructive size-5" />
            ) : null}
          </span>
        </div>
        <p id={statusId} aria-live="polite" className="min-h-5 text-sm" data-testid="username-status">
          {showError ? (
            <span className="text-destructive">{t(USERNAME_ERROR_KEY[firstError])}</span>
          ) : availability.state === 'free' ? (
            <span className="text-success">{t('usernameAvailable')}</span>
          ) : availability.state === 'taken' ? (
            <span className="text-destructive">{t('usernameTaken')}</span>
          ) : availability.state === 'failed' ? (
            <span className="text-destructive">{availability.message}</span>
          ) : availability.state === 'checking' ? (
            <span className="text-muted-foreground">{tr('checking')}</span>
          ) : (
            <span className="text-muted-foreground">{tr('rules')}</span>
          )}
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">{tr('consentRequired')}</legend>
        <ConsentRow
          id={`${id}-terms`}
          checked={acceptTerms}
          onChange={setAcceptTerms}
          href="/terms"
          linkText={t('termsLink')}
          prefix={t('acceptPrefix')}
        />
        <ConsentRow
          id={`${id}-privacy`}
          checked={acceptPrivacy}
          onChange={setAcceptPrivacy}
          href="/privacy"
          linkText={t('privacyLink')}
          prefix={t('acceptPrefix')}
        />
      </fieldset>

      <MarketingConsent id={`${id}-marketing`} checked={marketing} onChange={setMarketing} locked={submitting} />

      {createError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{createError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3">
        <Button
          type="submit"
          size="lg"
          className="disabled:not-data-[loading=true]:bg-muted disabled:not-data-[loading=true]:text-muted-foreground h-12 w-full text-base disabled:opacity-100 disabled:not-data-[loading=true]:shadow-none"
          loading={submitting}
          loadingLabel={ta('processing')}
          disabled={!canSubmit}
        >
          {tr('submit')}
        </Button>
        {identity ? (
          <p className="text-muted-foreground text-center text-xs">{tr('signedInAs', { identity })}</p>
        ) : null}
      </div>
    </form>
  );
}

function ConsentRow({
  id,
  checked,
  onChange,
  href,
  linkText,
  prefix,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  href: string;
  linkText: string;
  prefix: string;
}) {
  return (
    <div className="flex items-start gap-1">
      {/* 44px hit area around the 16px box (the label is a second target) */}
      <label htmlFor={id} className="-my-2 -ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <Checkbox
          id={id}
          checked={checked}
          aria-labelledby={`${id}-label`}
          onCheckedChange={v => onChange(v === true)}
          className="border-muted-foreground/70 size-6 rounded-md border-2"
        />
      </label>
      <span id={`${id}-label`} className="pt-0.5 text-sm leading-6">
        {prefix}{' '}
        <Link
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary decoration-primary/40 hover:decoration-primary font-medium underline underline-offset-4"
        >
          {linkText}
        </Link>
      </span>
    </div>
  );
}

/**
 * The optional DurianCloud-marketing box: its own box, label and note, visually apart from the Terms rows, off by
 * default, and never part of what lets the form submit. The whole sentence is the label, so it is a big tap target.
 * `locked` (the signup request is in flight) freezes it, box and both labels, so the choice on screen is always the
 * choice zinc is saving; it unlocks again if the signup fails.
 */
function MarketingConsent({
  id,
  checked,
  onChange,
  locked,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  locked: boolean;
}) {
  const tr = useTranslations('accountPages.register');
  const lock = locked ? 'pointer-events-none opacity-70' : '';
  return (
    <section
      aria-labelledby={`${id}-heading`}
      data-testid="marketing-consent"
      className="bg-secondary/60 flex flex-col gap-2 rounded-2xl border-2 border-dashed px-4 py-3"
    >
      <h2 id={`${id}-heading`} className="text-muted-foreground text-xs font-bold tracking-[0.14em] uppercase">
        {tr('marketingHeading')}
      </h2>
      <div className="flex items-start gap-1">
        <label
          htmlFor={id}
          className={`-my-2 -ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center ${lock}`}
        >
          <Checkbox
            id={id}
            checked={checked}
            disabled={locked}
            aria-describedby={`${id}-note`}
            onCheckedChange={v => onChange(v === true)}
            className="border-muted-foreground/70 size-6 rounded-md border-2"
          />
        </label>
        <label htmlFor={id} className={`min-h-11 cursor-pointer pt-0.5 text-sm leading-6 font-medium ${lock}`}>
          {tr('marketingLabel')}
        </label>
      </div>
      <p id={`${id}-note`} className="text-muted-foreground ps-11 text-xs leading-5">
        {tr('marketingNote')}
      </p>
    </section>
  );
}
