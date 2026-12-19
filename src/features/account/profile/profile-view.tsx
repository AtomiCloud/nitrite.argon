'use client';
import { BellRing, Info, Megaphone, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Mascot } from '@/components/brand/mascot';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { LanguagePicker } from '@/components/shell/language-picker';
import { ThemePicker } from '@/components/shell/theme-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import { marketingConsentDate, marketingConsentOn } from '../marketing-consent';
import { signInAgain } from '../sign-in-again';
import { emailNotificationsOn } from './email-notifications';
import { initials } from './initials';
import { BrandLoader } from '@/components/brand/brand-loader';

export interface ProfileData {
  userId: string;
  username: string;
  name: string | null;
  email: string | null;
  picture: string | null;
  roles: string[];
  emailNotifications: boolean | null;
  /** DurianCloud marketing opt-in; null = zinc did not say (read as off) */
  marketingConsent: boolean | null;
  /** when the choice last changed (ISO); null = never decided */
  marketingConsentAt: string | null;
}

export function ProfileView({ data }: { data: ProfileData }) {
  const t = useTranslations('profile');
  const tf = useTranslations('fields');
  const tp = useTranslations('accountPages.profile');
  const display = data.name ?? data.username;

  return (
    <div className="page-enter mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-7 md:py-12">
      <header className="bg-block text-block-foreground relative flex items-center gap-4 overflow-hidden rounded-[1.75rem] p-5 sm:gap-6 sm:p-7">
        <Avatar className="border-sun size-16 -rotate-3 border-[3px] md:size-24">
          {data.picture ? <AvatarImage src={data.picture} alt="" referrerPolicy="no-referrer" /> : null}
          <AvatarFallback className="bg-sun text-sun-foreground font-display text-xl font-extrabold md:text-3xl">
            {initials(display)}
          </AvatarFallback>
        </Avatar>
        <div className="relative z-10 flex min-w-0 flex-col gap-1.5">
          <h1 className="text-xs font-bold tracking-[0.16em] uppercase opacity-75">{t('pageTitle')}</h1>
          <p className="font-display truncate text-2xl leading-tight font-extrabold md:text-4xl" title={display}>
            {display}
          </p>
          <p className="truncate font-mono text-sm opacity-80" title={`@${data.username}`}>
            @{data.username}
          </p>
          {data.roles.length > 0 ? (
            <ul className="mt-1 flex flex-wrap gap-1.5" aria-label={t('rolesTitle')}>
              {data.roles.map(r => (
                <li key={r}>
                  <Badge className="bg-sun text-sun-foreground gap-1 font-bold">
                    <ShieldCheck className="size-3" aria-hidden="true" />
                    {r}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <Mascot
          mood="wave"
          className="pointer-events-none absolute -right-3 -bottom-8 hidden w-36 sm:block md:w-40"
          sizes="160px"
        />
      </header>

      <section aria-labelledby="profile-notifications" className="surface">
        <SectionTitle id="profile-notifications" icon={<BellRing className="size-4" />} title={tp('notifications')} />
        <EmailNotificationsRow userId={data.userId} initial={emailNotificationsOn(data.emailNotifications)} />
      </section>

      <section aria-labelledby="profile-marketing" className="surface" data-testid="profile-marketing">
        <SectionTitle id="profile-marketing" icon={<Megaphone className="size-4" />} title={tp('marketing')} />
        <MarketingConsentRow
          userId={data.userId}
          initial={marketingConsentOn(data.marketingConsent)}
          initialAt={data.marketingConsentAt}
        />
      </section>

      <section aria-labelledby="profile-preferences" className="surface" data-testid="profile-preferences">
        <SectionTitle
          id="profile-preferences"
          icon={<SlidersHorizontal className="size-4" />}
          title={tp('preferences')}
        />
        <div className="flex flex-col gap-5 px-5 py-5">
          <LanguagePicker />
          <ThemePicker />
        </div>
      </section>

      <section aria-labelledby="profile-account" className="surface">
        <SectionTitle id="profile-account" icon={<UserRound className="size-4" />} title={tp('account')} />
        <dl className="divide-y">
          <Field label={t('usernameTitle')} value={data.username} hint={t('usernameImmutable')} mono />
          <Field label={tf('name')} value={data.name} help={tp('nameHelp')} />
          <Field label={tf('email')} value={data.email} hint={t('emailSource')} />
          <Field label={t('userIdTitle')} value={data.userId} hint={t('userIdHelp')} mono copy />
        </dl>
      </section>

      {data.roles.length > 0 ? (
        <p className="text-muted-foreground flex items-center gap-2 px-1 text-xs">
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          {t('rolesDesc')} {t('managedByAdmins')}
        </p>
      ) : null}
    </div>
  );
}

function SectionTitle({ id, icon, title }: { id: string; icon: React.ReactNode; title: string }) {
  return (
    <h2
      id={id}
      className="font-display flex items-center gap-2 border-b-2 border-dashed px-5 py-4 text-lg font-extrabold [&_svg]:hidden"
    >
      {icon}
      {title}
    </h2>
  );
}

function Field({
  label,
  value,
  help,
  hint,
  mono,
  copy,
}: {
  label: string;
  value: string | null | undefined;
  /** shown under the value: only where the customer might want to act on it */
  help?: string;
  /** the rest of the explanation: behind an info button (focusable, opens on tap), not a line of text (Mobbin refs: Instagram settings, Trainline) */
  hint?: string;
  mono?: boolean;
  copy?: boolean;
}) {
  const tp = useTranslations('accountPages.profile');
  return (
    <div className="flex items-start justify-between gap-3 px-5 py-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
        <dd className={`text-base break-all ${mono ? 'font-mono' : 'font-semibold'}`}>{value || '—'}</dd>
        {help ? <p className="text-muted-foreground text-xs">{help}</p> : null}
      </div>
      <div className="flex shrink-0 items-center">
        {hint ? <HintButton hint={hint} /> : null}
        {copy && value ? <CopyButton value={value} label={tp('userIdCopy')} /> : null}
      </div>
    </div>
  );
}

/** The explanation of a read-only row, one tap or key press away (a native title is not reachable on touch or by keyboard). */
function HintButton({ hint }: { hint: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground size-11 shrink-0"
          aria-label={hint}
          data-testid="profile-hint"
        >
          <Info aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="max-w-72 text-sm">{hint}</PopoverContent>
    </Popover>
  );
}

/**
 * Booking-email opt-out. Optimistic: flip at once, revert on error, ignore
 * taps while saving, then show what zinc stored and refresh the viewer.
 */
function EmailNotificationsRow({ userId, initial }: { userId: string; initial: boolean }) {
  const t = useTranslations('profile');
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [saving, setSaving] = useState(false);
  const labelId = useId();
  const descId = useId();

  async function change(next: boolean) {
    if (saving) return;
    const previous = on;
    setOn(next);
    setSaving(true);
    const r = await callApi(
      () => browserApi().vUserEmailNotificationsUpdate(userId, '1', { enabled: next }),
      t('emailNotificationsError'),
    );
    setSaving(false);
    if (r.ok) {
      const saved = emailNotificationsOn(r.data?.emailNotifications);
      setOn(saved);
      toast.success(t(saved ? 'emailNotificationsOn' : 'emailNotificationsOff'));
      router.refresh();
    } else if (r.problem.status === 401) {
      signInAgain('/profile');
    } else {
      setOn(previous);
      toast.error(t('emailNotificationsError'));
    }
  }

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span id={labelId} className="text-sm font-semibold">
            {t('emailNotificationsTitle')}
          </span>
          <span id={descId} className="text-muted-foreground text-sm">
            {t('emailNotificationsDesc')}
          </span>
        </div>
        <Switch
          checked={on}
          disabled={saving}
          aria-labelledby={labelId}
          aria-describedby={descId}
          onCheckedChange={v => void change(v === true)}
          className="data-[state=unchecked]:bg-muted-foreground/70"
          data-testid="email-notifications"
        />
      </div>
      <p className="bg-secondary text-secondary-foreground rounded-lg px-3 py-2 text-xs">
        {t('emailNotificationsTicketNote')}
      </p>
    </div>
  );
}

/**
 * DurianCloud marketing opt-in (off by default, stored on the SnatcherSeal account). Flip at once, revert on error,
 * then show what zinc stored. While the save is in flight the switch stays focusable (aria-disabled + aria-busy, NOT
 * the native disabled attribute, which would drop keyboard focus to the page body) and an in-flight ref ignores every
 * further pointer or key activation, so one save is one write. A "Saving…" status (and the inline error, which is not a
 * toast) lives in a reserved line, so nothing jumps; the helper text says where the choice lives.
 */
function MarketingConsentRow({
  userId,
  initial,
  initialAt,
}: {
  userId: string;
  initial: boolean;
  initialAt: string | null;
}) {
  const t = useTranslations('accountPages.profile');
  const format = useFormatter();
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [at, setAt] = useState(initialAt);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const labelId = useId();
  const descId = useId();
  const storedId = useId();

  async function change(next: boolean) {
    if (inFlight.current) return;
    inFlight.current = true;
    const previous = on;
    setOn(next);
    setSaving(true);
    setFailed(false);
    try {
      const r = await callApi(
        () => browserApi().vUserMarketingConsentUpdate(userId, '1', { enabled: next }),
        t('marketingError'),
      );
      if (r.ok) {
        const saved = marketingConsentOn(r.data?.marketingConsent);
        setOn(saved);
        setAt(r.data?.marketingConsentAt ?? null);
        toast.success(t(saved ? 'marketingOn' : 'marketingOff'));
        router.refresh();
      } else if (r.problem.status === 401) {
        signInAgain('/profile');
      } else {
        setOn(previous);
        setFailed(true);
      }
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const when = marketingConsentDate(at);

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span id={labelId} className="text-sm font-semibold">
            {t('marketingTitle')}
          </span>
          <span id={descId} className="text-muted-foreground text-sm">
            {t('marketingDesc')}
          </span>
        </div>
        {/* the track stays 48x28; the ::after pad makes the real hit area 48x44 (WCAG 2.2 target size, thumb reach) */}
        <Switch
          checked={on}
          aria-disabled={saving || undefined}
          aria-busy={saving}
          aria-labelledby={labelId}
          aria-describedby={`${descId} ${storedId}`}
          onCheckedChange={v => void change(v === true)}
          className="data-[state=unchecked]:bg-muted-foreground/70 relative shrink-0 after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] aria-disabled:opacity-70"
          data-testid="marketing-consent-switch"
        />
      </div>
      <div className="min-h-5 text-sm" data-testid="marketing-consent-status-line">
        <p role="status" className="text-muted-foreground flex items-center gap-2">
          {saving ? (
            <>
              <BrandLoader className="size-4" />
              {t('marketingSaving')}
            </>
          ) : null}
        </p>
        {failed ? (
          <p role="alert" className="text-destructive" data-testid="marketing-consent-error">
            {t('marketingError')}
          </p>
        ) : null}
      </div>
      <div
        id={storedId}
        className="bg-secondary text-secondary-foreground flex flex-col gap-1 rounded-lg px-3 py-2 text-xs"
      >
        <p>{t('marketingStored')}</p>
        <p className="font-semibold" data-testid="marketing-consent-when">
          {when
            ? t('marketingSince', { date: format.dateTime(when, { dateStyle: 'medium', timeZone: 'Asia/Singapore' }) })
            : t('marketingNever')}
        </p>
      </div>
    </div>
  );
}
